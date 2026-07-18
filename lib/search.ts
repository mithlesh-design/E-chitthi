import { or, ilike, eq, desc } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, citizens } from "@/db/schema";

/* Staff search across grievances: reference, subject, body, and complainant
   name/mobile. Prototype uses ILIKE; swap for the Postgres FTS index (or
   OpenSearch) when volume grows. */

export async function searchGrievances(query: string, limit = 50) {
  const q = query.trim();
  if (!q) return [];
  const like = `%${q}%`;

  return db
    .select({
      id: grievanceCases.id,
      referenceNumber: grievanceCases.referenceNumber,
      title: grievanceCases.title,
      status: grievanceCases.currentStatus,
      district: grievanceCases.district,
      citizenName: citizens.name,
    })
    .from(grievanceCases)
    .leftJoin(citizens, eq(grievanceCases.citizenId, citizens.id))
    .where(
      or(
        ilike(grievanceCases.referenceNumber, like),
        ilike(grievanceCases.title, like),
        ilike(grievanceCases.complaintText, like),
        ilike(citizens.name, like),
        ilike(citizens.mobile, like)
      )
    )
    .orderBy(desc(grievanceCases.updatedAt))
    .limit(limit);
}
