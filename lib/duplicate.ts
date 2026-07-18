import { and, ne, eq, or, ilike, desc, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, citizens } from "@/db/schema";

/* Lightweight duplicate/related detection for the workbench. Prototype uses
   overlapping-token matching on title/text plus same-complainant signals; the
   Phase 3 clustering service replaces this with embeddings. Results are shown
   as candidates — merging is always a human decision. */

export type RelatedCase = {
  id: string;
  referenceNumber: string;
  title: string | null;
  status: string;
  reason: string;
};

function keywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 4)
    )
  ).slice(0, 8);
}

export async function findRelatedCases(caseId: string, limit = 5): Promise<RelatedCase[]> {
  const [c] = await db
    .select({
      id: grievanceCases.id,
      title: grievanceCases.title,
      complaintText: grievanceCases.complaintText,
      category: grievanceCases.category,
      district: grievanceCases.district,
      citizenId: grievanceCases.citizenId,
    })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, caseId))
    .limit(1);
  if (!c) return [];

  const terms = keywords(`${c.title ?? ""} ${c.complaintText ?? ""}`);
  const results = new Map<string, RelatedCase>();

  // 1) same complainant (strong signal)
  if (c.citizenId) {
    const rows = await db
      .select({
        id: grievanceCases.id,
        referenceNumber: grievanceCases.referenceNumber,
        title: grievanceCases.title,
        status: grievanceCases.currentStatus,
      })
      .from(grievanceCases)
      .where(and(eq(grievanceCases.citizenId, c.citizenId), ne(grievanceCases.id, caseId)))
      .limit(limit);
    for (const r of rows) results.set(r.id, { ...r, reason: "Same complainant" });
  }

  // 2) keyword overlap in title/text
  if (terms.length) {
    const clauses = terms.flatMap((t) => [
      ilike(grievanceCases.title, `%${t}%`),
      ilike(grievanceCases.complaintText, `%${t}%`),
    ]);
    const rows = await db
      .select({
        id: grievanceCases.id,
        referenceNumber: grievanceCases.referenceNumber,
        title: grievanceCases.title,
        status: grievanceCases.currentStatus,
      })
      .from(grievanceCases)
      .where(and(ne(grievanceCases.id, caseId), or(...clauses)))
      .orderBy(desc(grievanceCases.createdAt))
      .limit(limit);
    for (const r of rows) {
      if (!results.has(r.id)) results.set(r.id, { ...r, reason: "Similar wording" });
    }
  }

  return Array.from(results.values()).slice(0, limit);
}

export async function countOpenByCitizenMobile(mobile: string): Promise<number> {
  const [{ value }] = await db
    .select({ value: sql<number>`count(*)` })
    .from(grievanceCases)
    .innerJoin(citizens, eq(grievanceCases.citizenId, citizens.id))
    .where(eq(citizens.mobile, mobile));
  return Number(value);
}
