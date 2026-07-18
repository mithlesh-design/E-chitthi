import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, citizens, caseCommunications } from "@/db/schema";
import { formatReferenceNumber } from "@/lib/reference";

type CaseStatus =
  | "received"
  | "registered"
  | "under_review"
  | "forwarded"
  | "awaiting_dept_response"
  | "action_received"
  | "closed"
  | "reopened";

let seq = 1000;

export async function makeCitizen(over: Partial<typeof citizens.$inferInsert> = {}) {
  const [row] = await db
    .insert(citizens)
    .values({ name: "Test Citizen", mobile: "9000000000", district: "Central", ...over })
    .returning();
  return row;
}

export async function makeCase(
  over: Partial<typeof grievanceCases.$inferInsert> = {}
): Promise<typeof grievanceCases.$inferSelect> {
  const citizenId = over.citizenId ?? (await makeCitizen()).id;
  const [row] = await db
    .insert(grievanceCases)
    .values({
      referenceNumber: over.referenceNumber ?? formatReferenceNumber(2026, ++seq),
      citizenId,
      sourceChannel: "web_portal",
      intakeDatetime: new Date(),
      title: "Test grievance",
      complaintText: "Test complaint body.",
      category: "Police",
      district: "Central",
      priority: "normal",
      currentStatus: "registered" as CaseStatus,
      ...over,
    })
    .returning();
  return row;
}

export async function makeDraft(
  caseId: string,
  over: Partial<typeof caseCommunications.$inferInsert> = {}
) {
  const [row] = await db
    .insert(caseCommunications)
    .values({
      caseId,
      type: "forwarding_letter",
      direction: "outbound",
      subject: "Test letter",
      body: "Test letter body.",
      approvalState: "draft",
      ...over,
    })
    .returning();
  return row;
}

export async function getCase(id: string) {
  const [row] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, id)).limit(1);
  return row ?? null;
}
