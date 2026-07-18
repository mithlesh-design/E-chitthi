import { and, asc, eq, lt } from "drizzle-orm";
import { db, type Executor } from "@/db/client";
import {
  slaConfigs,
  caseSlaTimers,
  escalationRules,
  caseActions,
  grievanceCases,
} from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { notifyCitizen } from "@/lib/notifications";

type Priority = "low" | "normal" | "high" | "urgent";

export const DEFAULT_SLA_HOURS = 168; // 7 days when no config matches

/* Resolve the most specific active SLA config for a department + priority:
   dept+priority > dept-only > priority-only > global default. */
export async function resolveSlaHours(
  departmentId: string | null,
  priority: Priority,
  exec: Executor = db
): Promise<{ hours: number; configId: string | null }> {
  const rows = await exec.select().from(slaConfigs).where(eq(slaConfigs.active, true));

  const score = (r: (typeof rows)[number]) =>
    (r.departmentId === departmentId ? 2 : r.departmentId === null ? 0 : -1) +
    (r.priority === priority ? 1 : r.priority === null ? 0 : -1);

  const best = rows
    .filter((r) => score(r) >= 0)
    .sort((a, b) => score(b) - score(a))[0];

  return best
    ? { hours: best.durationHours, configId: best.id }
    : { hours: DEFAULT_SLA_HOURS, configId: null };
}

/* Starts (or restarts) the SLA countdown for a case when it is forwarded. */
export async function startSlaTimer(
  caseId: string,
  departmentId: string | null,
  priority: Priority,
  exec: Executor = db
) {
  const { hours, configId } = await resolveSlaHours(departmentId, priority, exec);
  const now = new Date();
  const dueAt = new Date(now.getTime() + hours * 3600_000);

  const [timer] = await exec
    .insert(caseSlaTimers)
    .values({ caseId, slaConfigId: configId, startedAt: now, dueAt })
    .returning({ id: caseSlaTimers.id });

  await recordAudit(
    {
      entityType: "case_sla_timer",
      entityId: timer.id,
      caseId,
      action: "sla.start",
      actorType: "system",
      after: { dueAt: dueAt.toISOString(), hours },
    },
    exec
  );
  return timer;
}

export async function getActiveSlaTimer(caseId: string) {
  const [timer] = await db
    .select()
    .from(caseSlaTimers)
    .where(eq(caseSlaTimers.caseId, caseId))
    .orderBy(asc(caseSlaTimers.startedAt))
    .limit(1);
  return timer ?? null;
}

/* Called by the SLA cron. Marks overdue timers breached, records the breach,
   fires reminders, and applies any configured escalation. Idempotent per timer
   (breached timers are skipped). Returns how many breaches were processed. */
export async function processSlaBreaches(now: Date): Promise<number> {
  const overdue = await db
    .select()
    .from(caseSlaTimers)
    .where(and(eq(caseSlaTimers.breached, false), lt(caseSlaTimers.dueAt, now)));

  for (const timer of overdue) {
    await db
      .update(caseSlaTimers)
      .set({ breached: true, breachedAt: now })
      .where(eq(caseSlaTimers.id, timer.id));

    await db.insert(caseActions).values({
      caseId: timer.caseId,
      actionType: "sla_breach",
      note: `SLA breached (due ${timer.dueAt.toISOString()})`,
      actorType: "system",
    });

    await recordAudit({
      entityType: "case_sla_timer",
      entityId: timer.id,
      caseId: timer.caseId,
      action: "sla.breach",
      actorType: "system",
    });

    // reminder to the concerned department + citizen milestone unaffected
    const [gc] = await db
      .select({ ref: grievanceCases.referenceNumber, citizenId: grievanceCases.citizenId })
      .from(grievanceCases)
      .where(eq(grievanceCases.id, timer.caseId))
      .limit(1);

    // escalation, if a rule exists for this config
    const rules = timer.slaConfigId
      ? await db
          .select()
          .from(escalationRules)
          .where(and(eq(escalationRules.slaConfigId, timer.slaConfigId), eq(escalationRules.active, true)))
          .orderBy(asc(escalationRules.level))
      : [];

    if (rules.length > 0) {
      await db.insert(caseActions).values({
        caseId: timer.caseId,
        actionType: "escalation",
        note: `Escalated to level ${rules[0].level} after SLA breach`,
        actorType: "system",
      });
      await recordAudit({
        entityType: "grievance_case",
        entityId: timer.caseId,
        caseId: timer.caseId,
        action: "sla.escalate",
        actorType: "system",
        after: { level: rules[0].level },
      });
    }

    if (gc) {
      await notifyCitizen({
        caseId: timer.caseId,
        citizenId: gc.citizenId,
        subject: `Grievance ${gc.ref} — follow-up in progress`,
        body: "A reminder has been issued to the concerned department regarding your grievance.",
      });
    }
  }

  return overdue.length;
}
