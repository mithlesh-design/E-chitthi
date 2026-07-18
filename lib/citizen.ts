import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, caseStatusHistory } from "@/db/schema";
import { CITIZEN_MILESTONE, type CaseStatus } from "@/lib/case-status";

/* Public-safe projection of a case for the citizen portal. Exposes only
   milestone status — never internal notes, AI inferences, or officer identity. */

export type PublicCase = {
  referenceNumber: string;
  subject: string | null;
  district: string | null;
  currentMilestone: string;
  status: CaseStatus;
  closedAt: Date | null;
  milestones: { label: string; at: Date }[];
};

export async function getPublicCase(ref: string): Promise<PublicCase | null> {
  const [c] = await db
    .select()
    .from(grievanceCases)
    .where(eq(grievanceCases.referenceNumber, ref))
    .limit(1);
  if (!c) return null;

  const history = await db
    .select()
    .from(caseStatusHistory)
    .where(eq(caseStatusHistory.caseId, c.id));

  const milestones = history
    .map((h) => ({ label: CITIZEN_MILESTONE[h.toStatus as CaseStatus], at: h.createdAt }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  return {
    referenceNumber: c.referenceNumber,
    subject: c.title,
    district: c.district,
    currentMilestone: CITIZEN_MILESTONE[c.currentStatus],
    status: c.currentStatus,
    closedAt: c.closedAt,
    milestones,
  };
}
