"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { grievanceCases, caseStatusHistory, caseActions, caseResponses } from "@/db/schema";
import { requirePermission } from "@/lib/guard";
import { PERMISSIONS } from "@/lib/rbac";
import { recordAudit } from "@/lib/audit";
import { notifyCitizen } from "@/lib/notifications";
import { canTransition } from "@/lib/case-status";
import { uploadCaseDocument } from "@/lib/documents";
import { scoreAndStoreResponse } from "@/lib/ai/response-score";

async function assertOwnedByActorDept(caseId: string, departmentId?: string | null) {
  const [gc] = await db
    .select({
      status: grievanceCases.currentStatus,
      dept: grievanceCases.currentDepartmentId,
      citizenId: grievanceCases.citizenId,
      ref: grievanceCases.referenceNumber,
      complaintText: grievanceCases.complaintText,
    })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, caseId))
    .limit(1);
  if (!gc) throw new Error("Case not found");
  if (departmentId && gc.dept !== departmentId) throw new Error("Case not assigned to your department");
  return gc;
}

export async function acceptCase(caseId: string) {
  const actor = await requirePermission(PERMISSIONS.DEPT_ACCEPT);
  const gc = await assertOwnedByActorDept(caseId, actor.departmentId);
  if (!canTransition(gc.status, "awaiting_dept_response")) return;

  await db
    .update(grievanceCases)
    .set({ currentStatus: "awaiting_dept_response", updatedAt: new Date() })
    .where(eq(grievanceCases.id, caseId));
  await db.insert(caseStatusHistory).values({
    caseId,
    fromStatus: gc.status,
    toStatus: "awaiting_dept_response",
    actorType: "human",
    changedBy: actor.id,
    note: "Accepted by department",
  });
  await db.insert(caseActions).values({
    caseId,
    actionType: "dept_accept",
    note: "Case accepted",
    actorType: "human",
    performedBy: actor.id,
  });
  await recordAudit({
    entityType: "grievance_case",
    entityId: caseId,
    caseId,
    action: "dept.accept",
    actorUserId: actor.id,
  });
  revalidatePath(`/dept/cases/${caseId}`);
  revalidatePath("/dept");
}

export async function rejectBack(caseId: string, reason: string) {
  const actor = await requirePermission(PERMISSIONS.DEPT_ACCEPT);
  const gc = await assertOwnedByActorDept(caseId, actor.departmentId);

  await db
    .update(grievanceCases)
    .set({ currentStatus: "under_review", currentDepartmentId: null, updatedAt: new Date() })
    .where(eq(grievanceCases.id, caseId));
  await db.insert(caseStatusHistory).values({
    caseId,
    fromStatus: gc.status,
    toStatus: "under_review",
    actorType: "human",
    changedBy: actor.id,
    note: `Returned by department: ${reason}`,
  });
  await recordAudit({
    entityType: "grievance_case",
    entityId: caseId,
    caseId,
    action: "dept.reject_back",
    actorUserId: actor.id,
    after: { reason },
  });
  revalidatePath(`/dept/cases/${caseId}`);
  revalidatePath("/dept");
}

const responseSchema = z.object({
  caseId: z.string().uuid(),
  responseType: z.enum(["interim", "final"]),
  actionTaken: z.string().trim().min(1, "Action note is required"),
});

export type ResponseState = { error: string | null };

/* Department posts an action-taken report. Final responses move the case to
   `action_received`. A task cannot be reported without an action note. */
export async function postResponse(_prev: ResponseState, formData: FormData): Promise<ResponseState> {
  const actor = await requirePermission(PERMISSIONS.DEPT_RESPOND);
  const parsed = responseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const gc = await assertOwnedByActorDept(d.caseId, actor.departmentId);

  let documentId: string | undefined;
  const file = formData.get("responseDoc");
  if (file instanceof File && file.size > 0) {
    const doc = await uploadCaseDocument({
      caseId: d.caseId,
      file,
      kind: "response_document",
      uploadedBy: actor.id,
    });
    documentId = doc.id;
  }

  const isFinal = d.responseType === "final" && canTransition(gc.status, "action_received");

  await db.transaction(async (tx) => {
    await tx.insert(caseResponses).values({
      caseId: d.caseId,
      departmentId: actor.departmentId ?? null,
      responseType: d.responseType,
      actionTaken: d.actionTaken,
      documentId,
      submittedBy: actor.id,
    });

    if (isFinal) {
      await tx
        .update(grievanceCases)
        .set({ currentStatus: "action_received", updatedAt: new Date() })
        .where(eq(grievanceCases.id, d.caseId));
      await tx.insert(caseStatusHistory).values({
        caseId: d.caseId,
        fromStatus: gc.status,
        toStatus: "action_received",
        actorType: "human",
        changedBy: actor.id,
        note: "Final action taken reported",
      });
      await notifyCitizen(
        {
          caseId: d.caseId,
          citizenId: gc.citizenId,
          subject: `Grievance ${gc.ref} — action received`,
          body: "The concerned department has reported the action taken on your grievance.",
        },
        tx
      );
    }

    await recordAudit(
      {
        entityType: "case_response",
        caseId: d.caseId,
        action: isFinal ? "dept.final_response" : "dept.interim_response",
        actorUserId: actor.id,
        after: { responseType: d.responseType },
      },
      tx
    );
  });

  // advisory AI scoring runs outside the transaction (external API call)
  if (isFinal) {
    await scoreAndStoreResponse({
      caseId: d.caseId,
      complaintText: gc.complaintText,
      actionTaken: d.actionTaken,
    });
  }

  revalidatePath(`/dept/cases/${d.caseId}`);
  revalidatePath(`/office/cases/${d.caseId}`);
  return { error: null };
}
