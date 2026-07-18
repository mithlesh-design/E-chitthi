import { describe, it, expect, vi } from "vitest";
import { redirect } from "next/navigation";
import { and, eq, like } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, auditEvents, aiInferences } from "@/db/schema";
import { createIntake } from "@/app/actions/intake";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeFormData, fakeFile } from "../helpers/formdata";

describe("createIntake (INTAKE_CREATE gate + case creation)", () => {
  it("rejects an unauthenticated caller", async () => {
    await expect(createIntake({ error: null }, makeFormData({ sourceChannel: "web_portal" }))).rejects.toThrow(
      "Not authorized"
    );
  });

  it("rejects a role without INTAKE_CREATE", async () => {
    withRole(ROLES.SIGNATORY);
    await expect(createIntake({ error: null }, makeFormData({ sourceChannel: "web_portal" }))).rejects.toThrow(
      "Not authorized"
    );
  });

  it("creates a received case with a formatted reference and audits it", async () => {
    withRole(ROLES.INWARD_CLERK);
    await createIntake(
      { error: null },
      makeFormData({
        sourceChannel: "physical_letter",
        title: "Streetlight out",
        complaintText: "The light has been off for a week.",
        senderName: "Asha",
        mobile: "9800000001",
      })
    );

    const rows = await db.select().from(grievanceCases);
    expect(rows).toHaveLength(1);
    expect(rows[0].currentStatus).toBe("received");
    expect(rows[0].referenceNumber).toMatch(/^GRV\/\d{4}\/\d{6}$/);

    expect(vi.mocked(redirect)).toHaveBeenCalledWith(
      expect.stringContaining(`/office/registration/${rows[0].id}`)
    );

    const audit = await db.select().from(auditEvents).where(eq(auditEvents.caseId, rows[0].id));
    expect(audit.some((a) => a.action === "intake.create" && a.actorType === "human")).toBe(true);
  });

  it("uploads a scanned document and runs OCR (blob + ocr stub) when provided", async () => {
    withRole(ROLES.INWARD_CLERK);
    await createIntake(
      { error: null },
      makeFormData({
        sourceChannel: "physical_letter",
        title: "Scanned complaint",
        complaintText: "See attached.",
        scan: fakeFile(),
      })
    );
    const [c] = await db.select().from(grievanceCases).where(like(grievanceCases.title, "Scanned%"));
    expect(c).toBeTruthy();
    // OCR inference recorded (machine actor, ocr-stub model)
    const inf = await db
      .select()
      .from(aiInferences)
      .where(and(eq(aiInferences.caseId, c.id), eq(aiInferences.type, "ocr_cleanup")));
    expect(inf).toHaveLength(1);
    expect(inf[0].modelVersion).toContain("ocr-stub");
  });
});
