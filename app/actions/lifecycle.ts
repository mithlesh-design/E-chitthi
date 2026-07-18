"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { grievanceCases, caseStatusHistory } from "@/db/schema";
import { requirePermission } from "@/lib/guard";
import { PERMISSIONS } from "@/lib/rbac";
import { recordAudit } from "@/lib/audit";
import { notifyCitizen } from "@/lib/notifications";
import { canTransition } from "@/lib/case-status";

const closeSchema = z.object({
  caseId: z.string().uuid(),
  reason: z.enum([
    "final_action_accepted",
    "office_disposal",
    "duplicate_merged",
    "out_of_jurisdiction",
    "incomplete_expired",
  ]),
  note: z.string().trim().min(1, "A closure note is required"),
});

export type LifecycleState = { error: string | null };

/* Policy-gated closure. A case never closes on forwarding — only here, by an
   officer with CASE_CLOSE, with a reason and note, and the citizen is notified. */
export async function closeCase(_prev: LifecycleState, formData: FormData): Promise<LifecycleState> {
  const actor = await requirePermission(PERMISSIONS.CASE_CLOSE);
  const parsed = closeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const [c] = await db
    .select({
      status: grievanceCases.currentStatus,
      citizenId: grievanceCases.citizenId,
      ref: grievanceCases.referenceNumber,
    })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, d.caseId))
    .limit(1);
  if (!c) return { error: "Case not found." };
  if (!canTransition(c.status, "closed")) {
    return { error: `A case in status "${c.status}" cannot be closed here.` };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(grievanceCases)
      .set({
        currentStatus: "closed",
        closureReason: d.reason,
        closureNote: d.note,
        closedBy: actor.id,
        closedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(grievanceCases.id, d.caseId));
    await tx.insert(caseStatusHistory).values({
      caseId: d.caseId,
      fromStatus: c.status,
      toStatus: "closed",
      actorType: "human",
      changedBy: actor.id,
      note: `Closed: ${d.reason.replace(/_/g, " ")} — ${d.note}`,
    });
    await notifyCitizen(
      {
        caseId: d.caseId,
        citizenId: c.citizenId,
        subject: `Grievance ${c.ref} — closed`,
        body: "Your grievance has been closed. If you are not satisfied, you may request a reopening.",
      },
      tx
    );
    await recordAudit(
      {
        entityType: "grievance_case",
        entityId: d.caseId,
        caseId: d.caseId,
        action: "case.close",
        actorUserId: actor.id,
        after: { reason: d.reason },
      },
      tx
    );
  });

  revalidatePath(`/office/cases/${d.caseId}`);
  return { error: null };
}

/* Officer reopens a closed case (e.g. after a citizen reopen request). */
export async function reopenCase(caseId: string) {
  const actor = await requirePermission(PERMISSIONS.CASE_TRIAGE);
  const [c] = await db
    .select({ status: grievanceCases.currentStatus })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, caseId))
    .limit(1);
  if (!c || !canTransition(c.status, "reopened")) return;

  await db
    .update(grievanceCases)
    .set({ currentStatus: "reopened", closedAt: null, updatedAt: new Date() })
    .where(eq(grievanceCases.id, caseId));
  await db.insert(caseStatusHistory).values({
    caseId,
    fromStatus: c.status,
    toStatus: "reopened",
    actorType: "human",
    changedBy: actor.id,
    note: "Reopened by office",
  });
  await recordAudit({
    entityType: "grievance_case",
    entityId: caseId,
    caseId,
    action: "case.reopen",
    actorUserId: actor.id,
  });
  revalidatePath(`/office/cases/${caseId}`);
}
