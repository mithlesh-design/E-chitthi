import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, aiInferences } from "@/db/schema";
import { runTriage, applyTriageSuggestions } from "@/app/actions/triage";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase } from "../helpers/factories";
import { snapshotCase, auditActions } from "../helpers/snapshot";

describe("triage — AI never has final authority (#2, #7)", () => {
  it("runTriage writes only machine inferences and leaves the case untouched", async () => {
    const c = await makeCase({ currentStatus: "registered", category: null, priority: "normal" });
    const before = await snapshotCase(c.id);

    withRole(ROLES.GRIEVANCE_OFFICER);
    await runTriage(c.id);

    const after = await snapshotCase(c.id);
    expect(after).toEqual(before); // case fields byte-identical

    const inf = await db.select().from(aiInferences).where(eq(aiInferences.caseId, c.id));
    expect(inf.length).toBeGreaterThan(0);
    // every AI row carries confidence + model version + timestamp (#7)
    for (const row of inf) {
      expect(row.confidence).not.toBeNull();
      expect(row.modelVersion).toBeTruthy();
      expect(row.createdAt).toBeInstanceOf(Date);
    }

    const audits = await auditActions(c.id);
    const triageAudit = audits.find((a) => a.action === "triage.generate");
    expect(triageAudit?.actorType).toBe("machine");
    expect(triageAudit?.actorUserId).toBeNull();
  });

  it("applyTriageSuggestions mutates the case as a human decision", async () => {
    const c = await makeCase({ currentStatus: "under_review", category: null, priority: "normal" });
    const actor = withRole(ROLES.GRIEVANCE_OFFICER);
    await applyTriageSuggestions({ caseId: c.id, category: "Police", subcategory: "FIR", priority: "high", urgencyFlag: true });

    const [updated] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(updated.category).toBe("Police");
    expect(updated.priority).toBe("high");
    expect(updated.urgencyFlag).toBe(true);

    const audits = await auditActions(c.id);
    const applyAudit = audits.find((a) => a.action === "triage.apply_suggestions");
    expect(applyAudit?.actorType).toBe("human");
    expect(applyAudit?.actorUserId).toBe(actor.id);
  });
});
