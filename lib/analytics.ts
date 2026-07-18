import { count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, departments, caseSlaTimers } from "@/db/schema";

export async function getKpis() {
  const rows = await db
    .select({ status: grievanceCases.currentStatus, value: count() })
    .from(grievanceCases)
    .groupBy(grievanceCases.currentStatus);
  const byStatus = Object.fromEntries(rows.map((r) => [r.status, r.value]));
  const total = rows.reduce((s, r) => s + r.value, 0);
  const closed = byStatus.closed ?? 0;
  const [{ breached }] = await db
    .select({ breached: count() })
    .from(caseSlaTimers)
    .where(eq(caseSlaTimers.breached, true));
  return { total, open: total - closed, closed, breached };
}

export async function getStatusDistribution() {
  const rows = await db
    .select({ label: grievanceCases.currentStatus, value: count() })
    .from(grievanceCases)
    .groupBy(grievanceCases.currentStatus);
  return rows.map((r) => ({ label: r.label as string, value: r.value }));
}

export async function getCategoryDistribution() {
  const rows = await db
    .select({ label: grievanceCases.category, value: count() })
    .from(grievanceCases)
    .where(isNotNull(grievanceCases.category))
    .groupBy(grievanceCases.category)
    .orderBy(desc(count()))
    .limit(8);
  return rows.map((r) => ({ label: r.label ?? "Uncategorized", value: r.value }));
}

export async function getMonthlyIntake() {
  const rows = await db
    .select({
      month: sql<string>`to_char(date_trunc('month', ${grievanceCases.intakeDatetime}), 'YYYY-MM')`,
      value: count(),
    })
    .from(grievanceCases)
    .groupBy(sql`date_trunc('month', ${grievanceCases.intakeDatetime})`)
    .orderBy(sql`date_trunc('month', ${grievanceCases.intakeDatetime})`);
  return rows.map((r) => ({ label: r.month, value: r.value }));
}

export type DeptResponsiveness = {
  name: string;
  assigned: number;
  responded: number;
  breached: number;
};

export async function getDepartmentResponsiveness(): Promise<DeptResponsiveness[]> {
  const depts = await db.select({ id: departments.id, name: departments.name }).from(departments);
  const cases = await db
    .select({ dept: grievanceCases.currentDepartmentId, status: grievanceCases.currentStatus, id: grievanceCases.id })
    .from(grievanceCases)
    .where(isNotNull(grievanceCases.currentDepartmentId));
  const breachRows = await db
    .select({ caseId: caseSlaTimers.caseId })
    .from(caseSlaTimers)
    .where(eq(caseSlaTimers.breached, true));
  const breachedCaseIds = new Set(breachRows.map((b) => b.caseId));

  return depts
    .map((d) => {
      const own = cases.filter((c) => c.dept === d.id);
      return {
        name: d.name,
        assigned: own.length,
        responded: own.filter((c) => c.status === "action_received" || c.status === "closed").length,
        breached: own.filter((c) => breachedCaseIds.has(c.id)).length,
      };
    })
    .filter((d) => d.assigned > 0);
}

export async function getAllCasesForExport() {
  return db
    .select({
      referenceNumber: grievanceCases.referenceNumber,
      status: grievanceCases.currentStatus,
      category: grievanceCases.category,
      priority: grievanceCases.priority,
      district: grievanceCases.district,
      source: grievanceCases.sourceChannel,
      intake: grievanceCases.intakeDatetime,
    })
    .from(grievanceCases)
    .orderBy(desc(grievanceCases.createdAt))
    .limit(5000);
}
