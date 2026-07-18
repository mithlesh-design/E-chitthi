import { describe, it, expect, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  grievanceCases,
  caseCommunications,
  caseAssignments,
  caseSlaTimers,
  caseStatusHistory,
  caseResponses,
} from "@/db/schema";

// Inject mid-transaction failures: startSlaTimer (used by dispatch) and
// notifyCitizen (used by postResponse) throw, so their transactions must roll back.
vi.mock("@/lib/sla", async (orig) => {
  const actual = (await orig()) as object;
  return { ...actual, startSlaTimer: vi.fn(async () => { throw new Error("boom: sla"); }) };
});
vi.mock("@/lib/notifications", async (orig) => {
  const actual = (await orig()) as object;
  return { ...actual, notifyCitizen: vi.fn(async () => { throw new Error("boom: notify"); }) };
});

import { dispatchDraftAction } from "@/app/actions/correspondence";
import { postResponse } from "@/app/actions/department";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase, makeDraft } from "../helpers/factories";
import { SEEDED_DEPTS } from "../helpers/db";

describe("transaction atomicity (#9)", () => {
  it("rolls back the entire dispatch when a mid-transaction write fails", async () => {
    const c = await makeCase({ currentStatus: "under_review" });
    const d = await makeDraft(c.id, { approvalState: "signed", targetDepartmentId: SEEDED_DEPTS.police });

    withRole(ROLES.SIGNATORY);
    await expect(dispatchDraftAction(d.id, "dept_portal")).rejects.toThrow();

    // NOTHING committed: comm still 'signed', case still 'under_review', no side effects
    const [comm] = await db.select().from(caseCommunications).where(eq(caseCommunications.id, d.id));
    expect(comm.approvalState).toBe("signed");
    const [after] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(after.currentStatus).toBe("under_review");
    expect(after.currentDepartmentId).toBeNull();
    expect(await db.select().from(caseAssignments).where(eq(caseAssignments.caseId, c.id))).toHaveLength(0);
    expect(await db.select().from(caseSlaTimers).where(eq(caseSlaTimers.caseId, c.id))).toHaveLength(0);
    const history = await db.select().from(caseStatusHistory).where(eq(caseStatusHistory.caseId, c.id));
    expect(history.some((h) => h.toStatus === "forwarded")).toBe(false);
  });

  it("rolls back a final department response when notification fails", async () => {
    const c = await makeCase({
      currentStatus: "awaiting_dept_response",
      currentDepartmentId: SEEDED_DEPTS.police,
    });
    withRole(ROLES.DEPT_NODAL);
    const fd = new FormData();
    fd.append("caseId", c.id);
    fd.append("responseType", "final");
    fd.append("actionTaken", "Action completed.");

    await expect(postResponse({ error: null }, fd)).rejects.toThrow();

    const [after] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(after.currentStatus).toBe("awaiting_dept_response"); // not advanced
    expect(await db.select().from(caseResponses).where(eq(caseResponses.caseId, c.id))).toHaveLength(0);
  });
});
