import { count, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  grievanceCases,
  auditEvents,
  caseStatusHistory,
  caseCommunications,
  aiInferences,
} from "@/db/schema";

/* A comparable snapshot of the mutable case fields — used to assert "AI never
   mutates the case" (#2) and atomicity rollback (#9). */
export async function snapshotCase(id: string) {
  const [c] = await db
    .select({
      currentStatus: grievanceCases.currentStatus,
      category: grievanceCases.category,
      subcategory: grievanceCases.subcategory,
      priority: grievanceCases.priority,
      urgencyFlag: grievanceCases.urgencyFlag,
      currentDepartmentId: grievanceCases.currentDepartmentId,
      currentOwnerId: grievanceCases.currentOwnerId,
      closedAt: grievanceCases.closedAt,
      closureReason: grievanceCases.closureReason,
    })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, id))
    .limit(1);
  return c;
}

async function countWhere(table: typeof auditEvents, caseId: string) {
  const [{ value }] = await db.select({ value: count() }).from(table).where(eq(table.caseId, caseId));
  return value;
}

/* Row counts for the append-only tables of a case — atomicity assertions. */
export async function caseRowCounts(caseId: string) {
  const [audit, history, comms, inferences] = await Promise.all([
    countWhere(auditEvents, caseId),
    db.select({ value: count() }).from(caseStatusHistory).where(eq(caseStatusHistory.caseId, caseId)),
    db.select({ value: count() }).from(caseCommunications).where(eq(caseCommunications.caseId, caseId)),
    db.select({ value: count() }).from(aiInferences).where(eq(aiInferences.caseId, caseId)),
  ]);
  return {
    audit,
    history: history[0].value,
    comms: comms[0].value,
    inferences: inferences[0].value,
  };
}

export async function auditActions(caseId: string) {
  const rows = await db
    .select({ action: auditEvents.action, actorType: auditEvents.actorType, actorUserId: auditEvents.actorUserId })
    .from(auditEvents)
    .where(eq(auditEvents.caseId, caseId));
  return rows;
}
