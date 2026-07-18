import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases } from "@/db/schema";
import { closeCase, reopenCase } from "@/app/actions/lifecycle";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase } from "../helpers/factories";
import { makeFormData } from "../helpers/formdata";

describe("lifecycle close/reopen (#3)", () => {
  it("closes an action_received case with reason + note", async () => {
    const c = await makeCase({ currentStatus: "action_received" });
    withRole(ROLES.GRIEVANCE_OFFICER);
    const res = await closeCase(
      { error: null },
      makeFormData({ caseId: c.id, reason: "final_action_accepted", note: "Resolved to satisfaction." })
    );
    expect(res.error).toBeNull();
    const [after] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(after.currentStatus).toBe("closed");
    expect(after.closedAt).not.toBeNull();
    expect(after.closureReason).toBe("final_action_accepted");
  });

  it("requires a closure note", async () => {
    const c = await makeCase({ currentStatus: "action_received" });
    withRole(ROLES.GRIEVANCE_OFFICER);
    const res = await closeCase(
      { error: null },
      makeFormData({ caseId: c.id, reason: "office_disposal", note: "" })
    );
    expect(res.error).toBeTruthy();
    const [after] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(after.currentStatus).toBe("action_received"); // unchanged
  });

  it("cannot close directly from forwarded", async () => {
    const c = await makeCase({ currentStatus: "forwarded" });
    withRole(ROLES.GRIEVANCE_OFFICER);
    const res = await closeCase(
      { error: null },
      makeFormData({ caseId: c.id, reason: "office_disposal", note: "n/a" })
    );
    expect(res.error).toMatch(/cannot be closed/);
  });

  it("reopens a closed case", async () => {
    const c = await makeCase({ currentStatus: "closed", closedAt: new Date() });
    withRole(ROLES.GRIEVANCE_OFFICER);
    await reopenCase(c.id);
    const [after] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(after.currentStatus).toBe("reopened");
    expect(after.closedAt).toBeNull();
  });
});
