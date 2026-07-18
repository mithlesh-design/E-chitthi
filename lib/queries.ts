import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, caseDocuments, aiInferences } from "@/db/schema";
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
