import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import {
  grievanceCases,
  caseDocuments,
  aiInferences,
  caseStatusHistory,
  caseCommunications,
  caseActions,
  caseResponses,
  departments,
  caseSlaTimers,
} from "@/db/schema";
import { inArray } from "drizzle-orm";
import type { CaseStatus } from "@/lib/case-status";

export async function getCasesByStatus(status: CaseStatus, limit = 50) {
  return db
    .select()
    .from(grievanceCases)
    .where(eq(grievanceCases.currentStatus, status))
    .orderBy(desc(grievanceCases.updatedAt))
    .limit(limit);
}

export async function getRecentCases(limit = 50) {
  return db
    .select()
    .from(grievanceCases)
    .orderBy(desc(grievanceCases.updatedAt))
    .limit(limit);
}

export async function getCaseDetail(id: string) {
  const [caseRow] = await db
    .select()
    .from(grievanceCases)
    .where(eq(grievanceCases.id, id))
    .limit(1);
  if (!caseRow) return null;

  const documents = await db
    .select()
    .from(caseDocuments)
    .where(eq(caseDocuments.caseId, id))
    .orderBy(desc(caseDocuments.createdAt));

  const [latestExtraction] = await db
    .select()
    .from(aiInferences)
    .where(eq(aiInferences.caseId, id))
    .orderBy(desc(aiInferences.createdAt))
    .limit(1);

  return { case: caseRow, documents, latestExtraction: latestExtraction ?? null };
}

export async function getLatestInference(caseId: string, type: string) {
  const [row] = await db
    .select()
    .from(aiInferences)
    .where(and(eq(aiInferences.caseId, caseId), eq(aiInferences.type, type as never)))
    .orderBy(desc(aiInferences.createdAt))
    .limit(1);
  return row ?? null;
}

export async function getOpenQueue(limit = 100) {
  return db
    .select()
    .from(grievanceCases)
    .where(ne(grievanceCases.currentStatus, "closed"))
    .orderBy(desc(grievanceCases.updatedAt))
    .limit(limit);
}

export type TriageSuggestions = {
  summary: string;
  category: string;
  subcategory: string;
  suggestedDepartment: string;
  urgency: string;
  urgencyReason: string;
  missingInfo: string[];
  isAbusive: boolean;
  isNonGrievance: boolean;
  confidence: number;
  modelVersion: string;
  at: Date;
};

export async function getLatestTriage(caseId: string): Promise<TriageSuggestions | null> {
  const [row] = await db
    .select()
    .from(aiInferences)
    .where(and(eq(aiInferences.caseId, caseId), eq(aiInferences.type, "summary")))
    .orderBy(desc(aiInferences.createdAt))
    .limit(1);
  if (!row) return null;
  const o = row.output as Record<string, unknown>;
  return {
    summary: String(o.summary ?? ""),
    category: String(o.category ?? ""),
    subcategory: String(o.subcategory ?? ""),
    suggestedDepartment: String(o.suggestedDepartment ?? ""),
    urgency: String(o.urgency ?? ""),
    urgencyReason: String(o.urgencyReason ?? ""),
    missingInfo: Array.isArray(o.missingInfo) ? (o.missingInfo as string[]) : [],
    isAbusive: Boolean(o.isAbusive),
    isNonGrievance: Boolean(o.isNonGrievance),
    confidence: row.confidence ?? 0,
    modelVersion: row.modelVersion,
    at: row.createdAt,
  };
}

export type TimelineEvent = {
  at: Date;
  kind: "status" | "communication" | "action" | "response";
  label: string;
  detail?: string | null;
  actorType?: string | null;
};

export async function getCaseTimeline(caseId: string): Promise<TimelineEvent[]> {
  const [statuses, comms, actions, responses] = await Promise.all([
    db.select().from(caseStatusHistory).where(eq(caseStatusHistory.caseId, caseId)),
    db.select().from(caseCommunications).where(eq(caseCommunications.caseId, caseId)),
    db.select().from(caseActions).where(eq(caseActions.caseId, caseId)),
    db.select().from(caseResponses).where(eq(caseResponses.caseId, caseId)),
  ]);

  const events: TimelineEvent[] = [
    ...statuses.map((s) => ({
      at: s.createdAt,
      kind: "status" as const,
      label: s.fromStatus ? `${s.fromStatus} → ${s.toStatus}` : `Status: ${s.toStatus}`,
      detail: s.note,
      actorType: s.actorType,
    })),
    ...comms.map((m) => ({
      at: m.createdAt,
      kind: "communication" as const,
      label: `${m.type.replace(/_/g, " ")} (${m.approvalState})`,
      detail: m.subject,
      actorType: "human",
    })),
    ...actions.map((a) => ({
      at: a.createdAt,
      kind: "action" as const,
      label: a.actionType,
      detail: a.note,
      actorType: a.actorType,
    })),
    ...responses.map((r) => ({
      at: r.submittedAt,
      kind: "response" as const,
      label: `Department ${r.responseType} response`,
      detail: r.actionTaken,
      actorType: "human",
    })),
  ];

  return events.sort((a, b) => b.at.getTime() - a.at.getTime());
}

export async function getActiveDepartments() {
  return db
    .select({ id: departments.id, name: departments.name, code: departments.code })
    .from(departments)
    .where(eq(departments.active, true))
    .orderBy(departments.name);
}

export async function getCommunication(id: string) {
  const [comm] = await db
    .select()
    .from(caseCommunications)
    .where(eq(caseCommunications.id, id))
    .limit(1);
  if (!comm) return null;
  const [gc] = await db
    .select({ referenceNumber: grievanceCases.referenceNumber })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, comm.caseId))
    .limit(1);
  return { comm, referenceNumber: gc?.referenceNumber ?? "" };
}

export async function getCaseCommunications(caseId: string) {
  return db
    .select()
    .from(caseCommunications)
    .where(eq(caseCommunications.caseId, caseId))
    .orderBy(desc(caseCommunications.createdAt));
}

export async function getPendingCorrespondence() {
  return db
    .select()
    .from(caseCommunications)
    .where(ne(caseCommunications.approvalState, "dispatched"))
    .orderBy(desc(caseCommunications.updatedAt))
    .limit(100);
}

export async function getDispatchLog() {
  return db
    .select()
    .from(caseCommunications)
    .where(eq(caseCommunications.approvalState, "dispatched"))
    .orderBy(desc(caseCommunications.dispatchedAt))
    .limit(100);
}

export async function getDepartmentInbox(departmentId: string) {
  return db
    .select()
    .from(grievanceCases)
    .where(
      and(
        eq(grievanceCases.currentDepartmentId, departmentId),
        inArray(grievanceCases.currentStatus, ["forwarded", "awaiting_dept_response", "action_received"])
      )
    )
    .orderBy(desc(grievanceCases.updatedAt))
    .limit(100);
}

export async function getCaseResponses(caseId: string) {
  return db
    .select()
    .from(caseResponses)
    .where(eq(caseResponses.caseId, caseId))
    .orderBy(desc(caseResponses.submittedAt));
}

export async function getDepartmentResponses(departmentId: string) {
  return db
    .select()
    .from(caseResponses)
    .where(eq(caseResponses.departmentId, departmentId))
    .orderBy(desc(caseResponses.submittedAt))
    .limit(100);
}

export type SlaStatus = "none" | "on_time" | "due_soon" | "breached";

export async function getSlaForCases(caseIds: string[]): Promise<Map<string, { dueAt: Date; breached: boolean }>> {
  if (caseIds.length === 0) return new Map();
  const rows = await db
    .select()
    .from(caseSlaTimers)
    .where(inArray(caseSlaTimers.caseId, caseIds))
    .orderBy(desc(caseSlaTimers.startedAt));
  const map = new Map<string, { dueAt: Date; breached: boolean }>();
  for (const r of rows) {
    if (!map.has(r.caseId)) map.set(r.caseId, { dueAt: r.dueAt, breached: r.breached });
  }
  return map;
}

export async function getTrackedCases() {
  const cases = await db
    .select()
    .from(grievanceCases)
    .where(inArray(grievanceCases.currentStatus, ["forwarded", "awaiting_dept_response"]))
    .orderBy(desc(grievanceCases.updatedAt))
    .limit(100);
  const sla = await getSlaForCases(cases.map((c) => c.id));
  return cases.map((c) => ({ ...c, sla: sla.get(c.id) ?? null }));
}
