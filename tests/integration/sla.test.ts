import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { caseSlaTimers, caseActions, auditEvents, notifications } from "@/db/schema";
import { resolveSlaHours, startSlaTimer, processSlaBreaches } from "@/lib/sla";
import { makeCase } from "../helpers/factories";
import { SEEDED_DEPTS } from "../helpers/db";

describe("SLA engine", () => {
  it("resolves hours by priority with a default fallback", async () => {
    expect((await resolveSlaHours(null, "urgent")).hours).toBe(48);
    expect((await resolveSlaHours(null, "high")).hours).toBe(120);
    expect((await resolveSlaHours(null, "normal")).hours).toBe(168); // falls back to default
  });

  it("starts a timer with a future due date", async () => {
    const c = await makeCase({ currentStatus: "forwarded", currentDepartmentId: SEEDED_DEPTS.police });
    await startSlaTimer(c.id, SEEDED_DEPTS.police, "high");
    const [timer] = await db.select().from(caseSlaTimers).where(eq(caseSlaTimers.caseId, c.id));
    expect(timer.dueAt.getTime()).toBeGreaterThan(timer.startedAt.getTime());
    expect(timer.breached).toBe(false);
  });

  it("processSlaBreaches breaches overdue timers and writes action + audit + notification", async () => {
    const c = await makeCase({ currentStatus: "awaiting_dept_response", currentDepartmentId: SEEDED_DEPTS.police });
    const past = new Date(Date.now() - 3 * 24 * 3600_000);
    await db.insert(caseSlaTimers).values({ caseId: c.id, startedAt: past, dueAt: past, breached: false });

    const processed = await processSlaBreaches(new Date());
    expect(processed).toBe(1);

    const [timer] = await db.select().from(caseSlaTimers).where(eq(caseSlaTimers.caseId, c.id));
    expect(timer.breached).toBe(true);
    expect(await db.select().from(caseActions).where(eq(caseActions.caseId, c.id))).not.toHaveLength(0);
    const audits = await db.select().from(auditEvents).where(eq(auditEvents.caseId, c.id));
    expect(audits.some((a) => a.action === "sla.breach" && a.actorType === "system")).toBe(true);
    expect(await db.select().from(notifications).where(eq(notifications.caseId, c.id))).not.toHaveLength(0);
  });
});
