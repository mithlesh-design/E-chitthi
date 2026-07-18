import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { auditEvents } from "@/db/schema";
import { runTriage } from "@/app/actions/triage";
import { confirmRegistration } from "@/app/actions/registration";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase } from "../helpers/factories";
import { makeFormData } from "../helpers/formdata";

const APPEND_ONLY = [
  "auditEvents",
  "aiInferences",
  "caseStatusHistory",
  "caseActions",
  "caseResponses",
  "caseAssignments",
  "caseSlaTimers",
  "caseGroups",
] as const;

describe("audit trail invariants (#6)", () => {
  it("append-only tables carry no updatedAt column", () => {
    for (const name of APPEND_ONLY) {
      const table = schema[name] as unknown as Record<string, unknown>;
      const keys = Object.keys(table);
      expect(keys).toContain("id");
      expect(keys).not.toContain("updatedAt");
    }
  });

  it("machine-origin audit rows have a null actor; human rows are attributed", async () => {
    // machine: AI triage
    const m = await makeCase({ currentStatus: "registered" });
    withRole(ROLES.GRIEVANCE_OFFICER);
    await runTriage(m.id);
    const mAudit = await db.select().from(auditEvents).where(eq(auditEvents.caseId, m.id));
    const gen = mAudit.find((a) => a.action === "triage.generate");
    expect(gen?.actorType).toBe("machine");
    expect(gen?.actorUserId).toBeNull();

    // human: registration
    const h = await makeCase({ currentStatus: "received" });
    const actor = withRole(ROLES.INWARD_CLERK);
    await confirmRegistration({ error: null }, makeFormData({ caseId: h.id, priority: "normal" }));
    const hAudit = await db.select().from(auditEvents).where(eq(auditEvents.caseId, h.id));
    const reg = hAudit.find((a) => a.action === "case.register");
    expect(reg?.actorType).toBe("human");
    expect(reg?.actorUserId).toBe(actor.id);
  });
});
