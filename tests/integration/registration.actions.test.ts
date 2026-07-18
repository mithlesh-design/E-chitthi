import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, caseStatusHistory, auditEvents } from "@/db/schema";
import { confirmRegistration } from "@/app/actions/registration";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase } from "../helpers/factories";
import { makeFormData } from "../helpers/formdata";

describe("confirmRegistration (received → registered)", () => {
  it("rejects a role without EXTRACTION_VERIFY", async () => {
    const c = await makeCase({ currentStatus: "received" });
    withRole(ROLES.SIGNATORY);
    await expect(
      confirmRegistration({ error: null }, makeFormData({ caseId: c.id, priority: "normal" }))
    ).rejects.toThrow("Not authorized");
  });

  it("registers a received case with verified metadata + audit + history", async () => {
    const c = await makeCase({ currentStatus: "received", category: null });
    withRole(ROLES.INWARD_CLERK);
    await confirmRegistration(
      { error: null },
      makeFormData({ caseId: c.id, priority: "high", category: "Police", district: "Central" })
    );

    const [updated] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(updated.currentStatus).toBe("registered");
    expect(updated.category).toBe("Police");
    expect(updated.priority).toBe("high");

    const history = await db.select().from(caseStatusHistory).where(eq(caseStatusHistory.caseId, c.id));
    expect(history.some((h) => h.toStatus === "registered")).toBe(true);

    const audit = await db.select().from(auditEvents).where(eq(auditEvents.caseId, c.id));
    expect(audit.some((a) => a.action === "case.register")).toBe(true);
  });

  it("refuses to register a case not in a registerable status", async () => {
    const c = await makeCase({ currentStatus: "under_review" });
    withRole(ROLES.INWARD_CLERK);
    const res = await confirmRegistration(
      { error: null },
      makeFormData({ caseId: c.id, priority: "normal" })
    );
    expect(res.error).toMatch(/Cannot register/);
    const [same] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(same.currentStatus).toBe("under_review");
  });
});
