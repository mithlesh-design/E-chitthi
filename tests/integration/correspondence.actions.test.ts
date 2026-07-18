import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  grievanceCases,
  caseCommunications,
  caseAssignments,
  caseSlaTimers,
  notifications,
} from "@/db/schema";
import {
  submitDraftAction,
  approveDraftAction,
  signDraftAction,
  dispatchDraftAction,
} from "@/app/actions/correspondence";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase, makeDraft } from "../helpers/factories";
import { SEEDED_DEPTS } from "../helpers/db";

async function commState(id: string) {
  const [c] = await db.select().from(caseCommunications).where(eq(caseCommunications.id, id));
  return c.approvalState;
}

describe("correspondence approval chain + dispatch routing (#1, #3)", () => {
  it("blocks a non-signatory from signing (human gate)", async () => {
    const c = await makeCase({ currentStatus: "under_review" });
    const d = await makeDraft(c.id, { approvalState: "approved" });
    withRole(ROLES.GRIEVANCE_OFFICER);
    await expect(signDraftAction(d.id)).rejects.toThrow("Not authorized");
  });

  it("rejects a non-adjacent approval jump (draft → approved)", async () => {
    const c = await makeCase({ currentStatus: "under_review" });
    const d = await makeDraft(c.id, { approvalState: "draft" });
    withRole(ROLES.GRIEVANCE_OFFICER);
    await expect(approveDraftAction(d.id)).rejects.toThrow(/Cannot move draft/);
    expect(await commState(d.id)).toBe("draft"); // unchanged
  });

  it("runs the full chain and routes the case on dispatch (no auto-close)", async () => {
    const c = await makeCase({ currentStatus: "under_review" });
    const d = await makeDraft(c.id, {
      approvalState: "draft",
      type: "forwarding_letter",
      targetDepartmentId: SEEDED_DEPTS.police,
    });

    withRole(ROLES.GRIEVANCE_OFFICER);
    await submitDraftAction(d.id);
    expect(await commState(d.id)).toBe("pending_approval");
    await approveDraftAction(d.id);
    expect(await commState(d.id)).toBe("approved");

    withRole(ROLES.SIGNATORY);
    await signDraftAction(d.id);
    expect(await commState(d.id)).toBe("signed");
    await dispatchDraftAction(d.id, "dept_portal");
    expect(await commState(d.id)).toBe("dispatched");

    const [routed] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(routed.currentStatus).toBe("forwarded"); // not closed (#3)
    expect(routed.closedAt).toBeNull();
    expect(routed.currentDepartmentId).toBe(SEEDED_DEPTS.police);

    // transactional side effects all present
    expect(await db.select().from(caseAssignments).where(eq(caseAssignments.caseId, c.id))).toHaveLength(1);
    expect(await db.select().from(caseSlaTimers).where(eq(caseSlaTimers.caseId, c.id))).toHaveLength(1);
    expect(await db.select().from(notifications).where(eq(notifications.caseId, c.id))).not.toHaveLength(0);
  });

  it("only the signatory can dispatch", async () => {
    const c = await makeCase({ currentStatus: "under_review" });
    const d = await makeDraft(c.id, { approvalState: "signed", targetDepartmentId: SEEDED_DEPTS.police });
    withRole(ROLES.SECTION_OFFICER);
    await expect(dispatchDraftAction(d.id, "dept_portal")).rejects.toThrow("Not authorized");
  });
});
