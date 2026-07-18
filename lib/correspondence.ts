import { eq } from "drizzle-orm";
import { db, type Executor } from "@/db/client";
import {
  caseCommunications,
  grievanceCases,
  caseStatusHistory,
  caseAssignments,
} from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { notifyCitizen } from "@/lib/notifications";
import { canTransition } from "@/lib/case-status";
import { CITIZEN_MILESTONE } from "@/lib/case-status";
import { startSlaTimer } from "@/lib/sla";

type ApprovalState = "draft" | "pending_approval" | "approved" | "signed" | "dispatched" | "rejected";
type CommType =
  | "forwarding_letter"
  | "clarification_request"
  | "internal_note"
  | "escalation_memo"
  | "closure_communication"
  | "reminder_notice"
  | "common_covering_letter";

const ORDER: ApprovalState[] = ["draft", "pending_approval", "approved", "signed", "dispatched"];

function isNext(from: ApprovalState, to: ApprovalState): boolean {
  return ORDER.indexOf(to) === ORDER.indexOf(from) + 1;
}

async function loadComm(id: string, exec: Executor = db) {
  const [c] = await exec.select().from(caseCommunications).where(eq(caseCommunications.id, id)).limit(1);
  return c ?? null;
}

export async function createDraft(params: {
  caseId: string;
  type: CommType;
  subject: string;
  body: string;
  targetDepartmentId?: string | null;
  createdBy: string;
}) {
  const [comm] = await db
    .insert(caseCommunications)
    .values({
      caseId: params.caseId,
      type: params.type,
      direction: params.type === "internal_note" ? "internal" : "outbound",
      subject: params.subject,
      body: params.body,
      targetDepartmentId: params.targetDepartmentId ?? null,
      approvalState: "draft",
      createdBy: params.createdBy,
    })
    .returning();

  await recordAudit({
    entityType: "case_communication",
    entityId: comm.id,
    caseId: params.caseId,
    action: "draft.create",
    actorUserId: params.createdBy,
    after: { type: params.type, subject: params.subject },
  });
  return comm;
}

async function advance(
  id: string,
  to: ApprovalState,
  actorId: string,
  action: string,
  set: Partial<typeof caseCommunications.$inferInsert> = {},
  exec: Executor = db
) {
  const c = await loadComm(id, exec);
  if (!c) throw new Error("Communication not found");
  if (to !== "rejected" && !isNext(c.approvalState, to)) {
    throw new Error(`Cannot move ${c.approvalState} → ${to}`);
  }
  await exec
    .update(caseCommunications)
    .set({ approvalState: to, updatedAt: new Date(), ...set })
    .where(eq(caseCommunications.id, id));
  await recordAudit(
    {
      entityType: "case_communication",
      entityId: id,
      caseId: c.caseId,
      action,
      actorUserId: actorId,
      before: { approvalState: c.approvalState },
      after: { approvalState: to },
    },
    exec
  );
  return c;
}

export const submitForApproval = (id: string, actorId: string) =>
  advance(id, "pending_approval", actorId, "draft.submit");

export const approveDraft = (id: string, actorId: string) =>
  advance(id, "approved", actorId, "draft.approve", { approvedBy: actorId });

export const signDraft = (id: string, actorId: string) =>
  advance(id, "signed", actorId, "draft.sign", { signedBy: actorId });

export const rejectDraft = (id: string, actorId: string) =>
  advance(id, "rejected", actorId, "draft.reject");

/* Dispatch: immutable dispatch event. For a forwarding letter this also routes
   the case (under_review → forwarded), assigns the department as primary owner,
   and notifies the citizen of the milestone. */
export async function dispatchDraft(id: string, actorId: string, channel: "official_email" | "dept_portal" | "api" | "eoffice" | "hard_copy") {
  return db.transaction(async (tx) => {
    const c = await advance(
      id,
      "dispatched",
      actorId,
      "dispatch.send",
      { dispatchedAt: new Date(), channel },
      tx
    );

    if (c.type === "forwarding_letter" && c.targetDepartmentId) {
      const [gc] = await tx
        .select({
          status: grievanceCases.currentStatus,
          citizenId: grievanceCases.citizenId,
          ref: grievanceCases.referenceNumber,
          priority: grievanceCases.priority,
        })
        .from(grievanceCases)
        .where(eq(grievanceCases.id, c.caseId))
        .limit(1);

      if (gc && canTransition(gc.status, "forwarded")) {
        await tx
          .update(grievanceCases)
          .set({
            currentStatus: "forwarded",
            currentDepartmentId: c.targetDepartmentId,
            updatedAt: new Date(),
          })
          .where(eq(grievanceCases.id, c.caseId));

        await tx.insert(caseStatusHistory).values({
          caseId: c.caseId,
          fromStatus: gc.status,
          toStatus: "forwarded",
          actorType: "human",
          changedBy: actorId,
          note: "Forwarded to department on dispatch",
        });

        await tx.insert(caseAssignments).values({
          caseId: c.caseId,
          assigneeDepartmentId: c.targetDepartmentId,
          roleContext: "receiving_department",
          isPrimary: true,
          assignedBy: actorId,
        });

        await startSlaTimer(c.caseId, c.targetDepartmentId, gc.priority, tx);

        await notifyCitizen(
          {
            caseId: c.caseId,
            citizenId: gc.citizenId,
            subject: `Update on grievance ${gc.ref}`,
            body: `Your grievance has been forwarded to the concerned department. Current status: ${CITIZEN_MILESTONE.forwarded}.`,
          },
          tx
        );
      }
    }

    return c;
  });
}
