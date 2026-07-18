import "dotenv/config";
import { count, eq, like } from "drizzle-orm";
import { db } from "./client";
import {
  grievanceCases,
  citizens,
  departments,
  caseStatusHistory,
  caseSlaTimers,
} from "./schema";
import { formatReferenceNumber } from "../lib/reference";

/* Demo dataset: sample grievances across the lifecycle so dashboards, the
   tracking view, clusters, and analytics all show content immediately. Run
   AFTER db:seed (which creates departments/users). Idempotent-ish: skips if
   demo cases already exist. */

type Priority = "low" | "normal" | "high" | "urgent";
type Status =
  | "received"
  | "registered"
  | "under_review"
  | "forwarded"
  | "awaiting_dept_response"
  | "closed";

async function main() {
  const [{ existing }] = await db
    .select({ existing: count() })
    .from(grievanceCases)
    .where(like(grievanceCases.title, "[demo]%"));
  if (existing > 0) {
    console.log("Demo data already present. Skipping.");
    return;
  }

  const [police] = await db.select().from(departments).where(eq(departments.code, "POL")).limit(1);
  const now = new Date();
  const year = now.getFullYear();
  const [{ base }] = await db
    .select({ base: count() })
    .from(grievanceCases)
    .where(like(grievanceCases.referenceNumber, `GRV/${year}/%`));
  let seq = base;

  async function makeCitizen(name: string, mobile: string, district: string) {
    const [c] = await db
      .insert(citizens)
      .values({ name, mobile, district, state: "Statewide" })
      .returning({ id: citizens.id });
    return c.id;
  }

  async function makeCase(opts: {
    title: string;
    body: string;
    category: string;
    district: string;
    priority: Priority;
    status: Status;
    citizenId: string;
    forwarded?: boolean;
    slaHoursFromNow?: number; // negative = breached
  }) {
    seq += 1;
    const ref = formatReferenceNumber(year, seq);
    const [gc] = await db
      .insert(grievanceCases)
      .values({
        referenceNumber: ref,
        citizenId: opts.citizenId,
        sourceChannel: "web_portal",
        intakeDatetime: now,
        title: `[demo] ${opts.title}`,
        complaintText: opts.body,
        category: opts.category,
        district: opts.district,
        priority: opts.priority,
        currentStatus: opts.status,
        currentDepartmentId: opts.forwarded ? police?.id ?? null : null,
      })
      .returning({ id: grievanceCases.id });

    await db.insert(caseStatusHistory).values({
      caseId: gc.id,
      toStatus: opts.status,
      actorType: "human",
      note: "Demo seed",
    });

    if (opts.forwarded && opts.slaHoursFromNow !== undefined) {
      const dueAt = new Date(now.getTime() + opts.slaHoursFromNow * 3600_000);
      await db.insert(caseSlaTimers).values({
        caseId: gc.id,
        startedAt: now,
        dueAt,
        breached: opts.slaHoursFromNow < 0,
        breachedAt: opts.slaHoursFromNow < 0 ? now : null,
      });
    }
    return gc.id;
  }

  console.log("Seeding demo grievances…");
  const c1 = await makeCitizen("Asha Devi", "9800000001", "Central");
  const c2 = await makeCitizen("Ravi Kumar", "9800000002", "Central");
  const c3 = await makeCitizen("Sunita Rao", "9800000003", "Central");
  const c4 = await makeCitizen("Imran Ali", "9800000004", "North");
  const c5 = await makeCitizen("Meena Iyer", "9800000005", "Central");

  // cluster: 3 police-related, Central, under_review (ungrouped)
  await makeCase({ title: "No FIR registered at station", body: "Repeated refusal to register FIR.", category: "Police", district: "Central", priority: "high", status: "under_review", citizenId: c1 });
  await makeCase({ title: "Delay in police verification", body: "Passport verification pending 3 months.", category: "Police", district: "Central", priority: "normal", status: "under_review", citizenId: c2 });
  await makeCase({ title: "Harassment complaint ignored", body: "Complaint not acted upon.", category: "Police", district: "Central", priority: "urgent", status: "under_review", citizenId: c3 });

  // other statuses
  await makeCase({ title: "Streetlight not working", body: "Dark street, safety concern.", category: "Municipal", district: "North", priority: "normal", status: "received", citizenId: c4 });
  await makeCase({ title: "Water supply irregular", body: "No water for a week.", category: "Municipal", district: "Central", priority: "high", status: "registered", citizenId: c5 });

  // forwarded, on-time SLA + breached SLA
  await makeCase({ title: "Noise complaint forwarded", body: "Loud construction at night.", category: "Police", district: "Central", priority: "normal", status: "forwarded", citizenId: c2, forwarded: true, slaHoursFromNow: 72 });
  await makeCase({ title: "Overdue: theft report", body: "No update from department.", category: "Police", district: "Central", priority: "high", status: "awaiting_dept_response", citizenId: c1, forwarded: true, slaHoursFromNow: -24 });

  console.log("Done. Demo grievances created (prefixed [demo]).");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
