"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, caseDocuments, caseStatusHistory, aiInferences } from "@/db/schema";
import { requirePermission } from "@/lib/guard";
import { PERMISSIONS } from "@/lib/rbac";
import { recordAudit } from "@/lib/audit";
import { canTransition } from "@/lib/case-status";
import { generateTriage, TRIAGE_MODEL } from "@/lib/ai/triage";
import { translateAndStore } from "@/lib/ai/translate";

async function loadCase(caseId: string) {
  const [c] = await db
    .select()
    .from(grievanceCases)
    .where(eq(grievanceCases.id, caseId))
    .limit(1);
  return c ?? null;
}

export async function beginReview(caseId: string) {
  const actor = await requirePermission(PERMISSIONS.CASE_TRIAGE);
  const c = await loadCase(caseId);
  if (!c) return;
  if (!canTransition(c.currentStatus, "under_review")) return;

  await db
    .update(grievanceCases)
    .set({ currentStatus: "under_review", currentOwnerId: actor.id, updatedAt: new Date() })
    .where(eq(grievanceCases.id, caseId));
  await db.insert(caseStatusHistory).values({
    caseId,
    fromStatus: c.currentStatus,
    toStatus: "under_review",
    actorType: "human",
    changedBy: actor.id,
    note: "Review started",
  });
  await recordAudit({
    entityType: "grievance_case",
    entityId: caseId,
    caseId,
    action: "case.begin_review",
    actorUserId: actor.id,
  });
  revalidatePath(`/office/cases/${caseId}`);
}

/* Runs AI triage and persists suggestions as AIInference rows (machine actor).
   Nothing on the case changes — the officer applies suggestions explicitly. */
export async function runTriage(caseId: string) {
  await requirePermission(PERMISSIONS.CASE_TRIAGE);
  const c = await loadCase(caseId);
  if (!c) return;

  const [doc] = await db
    .select({ ocrText: caseDocuments.ocrText })
    .from(caseDocuments)
    .where(eq(caseDocuments.caseId, caseId))
    .limit(1);

  const result = await generateTriage({
    title: c.title,
    complaintText: c.complaintText,
    ocrText: doc?.ocrText ?? null,
    district: c.district,
  });

  if (!result) {
    await recordAudit({
      entityType: "grievance_case",
      entityId: caseId,
      caseId,
      action: "triage.failed",
      actorType: "machine",
    });
    revalidatePath(`/office/cases/${caseId}`);
    return;
  }

  const rows = [
    { type: "summary" as const, output: result },
    {
      type: "category_suggestion" as const,
      output: { category: result.category, subcategory: result.subcategory },
    },
    { type: "department_suggestion" as const, output: { department: result.suggestedDepartment } },
    {
      type: "urgency_suggestion" as const,
      output: { urgency: result.urgency, reason: result.urgencyReason },
    },
    { type: "missing_info" as const, output: { items: result.missingInfo } },
    {
      type: "abuse_flag" as const,
      output: { isAbusive: result.isAbusive, isNonGrievance: result.isNonGrievance },
    },
  ];

  await db.insert(aiInferences).values(
    rows.map((r) => ({
      caseId,
      type: r.type,
      output: r.output as Record<string, unknown>,
      confidence: result.confidence,
      modelVersion: TRIAGE_MODEL,
    }))
  );

  await recordAudit({
    entityType: "grievance_case",
    entityId: caseId,
    caseId,
    action: "triage.generate",
    actorType: "machine",
    after: { confidence: result.confidence, model: TRIAGE_MODEL },
  });
  revalidatePath(`/office/cases/${caseId}`);
}

export async function translateCaseAction(caseId: string) {
  await requirePermission(PERMISSIONS.CASE_VIEW);
  const c = await loadCase(caseId);
  if (!c?.complaintText) return;
  await translateAndStore(caseId, c.complaintText);
  revalidatePath(`/office/cases/${caseId}`);
}

/* Officer accepts AI suggestions into the case record (human decision). */
export async function applyTriageSuggestions(input: {
  caseId: string;
  category?: string;
  subcategory?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  urgencyFlag?: boolean;
}) {
  const actor = await requirePermission(PERMISSIONS.CASE_TRIAGE);
  const c = await loadCase(input.caseId);
  if (!c) return;

  await db
    .update(grievanceCases)
    .set({
      category: input.category ?? c.category,
      subcategory: input.subcategory ?? c.subcategory,
      priority: input.priority ?? c.priority,
      urgencyFlag: input.urgencyFlag ?? c.urgencyFlag,
      updatedAt: new Date(),
    })
    .where(eq(grievanceCases.id, input.caseId));

  await recordAudit({
    entityType: "grievance_case",
    entityId: input.caseId,
    caseId: input.caseId,
    action: "triage.apply_suggestions",
    actorType: "human",
    actorUserId: actor.id,
    after: { category: input.category, priority: input.priority },
  });
  revalidatePath(`/office/cases/${input.caseId}`);
}
