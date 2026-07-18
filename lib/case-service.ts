import { count, like } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, citizens, caseStatusHistory } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { formatReferenceNumber } from "@/lib/reference";

type SourceChannel =
  | "physical_letter"
  | "email"
  | "web_portal"
  | "mobile_app"
  | "assisted_entry"
  | "api_eoffice";

export type IntakeInput = {
  sourceChannel: SourceChannel;
  receivedOffice?: string;
  title?: string;
  complaintText?: string;
  language?: string;
  district?: string;
  intakeDatetime?: Date;
  citizen?: {
    name?: string;
    mobile?: string;
    email?: string;
    postalAddress?: string;
    district?: string;
    state?: string;
  };
};

async function nextReferenceNumber(year: number): Promise<string> {
  const [{ value }] = await db
    .select({ value: count() })
    .from(grievanceCases)
    .where(like(grievanceCases.referenceNumber, `GRV/${year}/%`));
  return formatReferenceNumber(year, value + 1);
}

/* Creates a raw intake record in `received` status. AI has touched nothing yet;
   extraction/registration happen in later stages with human confirmation. */
export async function createIntakeCase(input: IntakeInput, actorUserId?: string) {
  const now = new Date();
  const referenceNumber = await nextReferenceNumber(now.getFullYear());

  let citizenId: string | undefined;
  const c = input.citizen;
  if (c && (c.name || c.mobile || c.email || c.postalAddress)) {
    const [row] = await db
      .insert(citizens)
      .values({
        name: c.name,
        mobile: c.mobile,
        email: c.email,
        postalAddress: c.postalAddress,
        district: c.district,
        state: c.state,
      })
      .returning({ id: citizens.id });
    citizenId = row.id;
  }

  const [created] = await db
    .insert(grievanceCases)
    .values({
      referenceNumber,
      citizenId,
      sourceChannel: input.sourceChannel,
      intakeDatetime: input.intakeDatetime ?? now,
      receivedOffice: input.receivedOffice,
      title: input.title,
      complaintText: input.complaintText,
      language: input.language,
      district: input.district ?? c?.district,
      currentStatus: "received",
    })
    .returning();

  await db.insert(caseStatusHistory).values({
    caseId: created.id,
    toStatus: "received",
    actorType: "human",
    changedBy: actorUserId ?? null,
    note: "Intake created",
  });

  await recordAudit({
    entityType: "grievance_case",
    entityId: created.id,
    caseId: created.id,
    action: "intake.create",
    actorType: "human",
    actorUserId: actorUserId ?? null,
    after: { referenceNumber, sourceChannel: input.sourceChannel },
  });

  return created;
}

export async function countCasesByStatus() {
  const rows = await db
    .select({ status: grievanceCases.currentStatus, value: count() })
    .from(grievanceCases)
    .groupBy(grievanceCases.currentStatus);
  return Object.fromEntries(rows.map((r) => [r.status, r.value])) as Record<string, number>;
}
