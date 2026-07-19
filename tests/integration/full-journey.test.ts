import { describe, it, expect } from "vitest";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  grievanceCases,
  caseCommunications,
  caseSlaTimers,
  caseAssignments,
  notifications,
  auditEvents,
  aiInferences,
} from "@/db/schema";

import { submitGrievance } from "@/app/actions/citizen";
import { confirmRegistration } from "@/app/actions/registration";
import { beginReview, runTriage, applyTriageSuggestions } from "@/app/actions/triage";
import {
  saveDraft,
  submitDraftAction,
  approveDraftAction,
  signDraftAction,
  dispatchDraftAction,
} from "@/app/actions/correspondence";
import { acceptCase, postResponse } from "@/app/actions/department";
import { closeCase } from "@/app/actions/lifecycle";
import { getPublicCase } from "@/lib/citizen";
import { CITIZEN_MILESTONE } from "@/lib/case-status";

import { ROLES } from "@/lib/rbac";
import { withRole, asAnon } from "../setup.integration";
import { makeFormData } from "../helpers/formdata";
import { SEEDED_DEPTS } from "../helpers/db";

const prev = { error: null };
const status = async (id: string) =>
  (await db.select().from(grievanceCases).where(eq(grievanceCases.id, id)).limit(1))[0].currentStatus;

/* One grievance, cradle to grave, across citizen → clerk → officer → signatory
   → department → officer → citizen. Asserts the observable state at every
   milestone — the whole platform working as one flow. */
describe("full user journey: submission → dispatch → department action → closure → tracking", () => {
  it("walks a grievance through its entire lifecycle", async () => {
    // 1. CITIZEN submits (public, no auth)
    asAnon();
    await submitGrievance(
      prev,
      makeFormData({
        senderName: "Asha Devi",
        mobile: "9800000001",
        district: "Central",
        title: "No FIR registered at station",
        complaintText: "Repeated refusal to register my FIR.",
      })
    );
    const [c] = await db.select().from(grievanceCases).orderBy(desc(grievanceCases.createdAt)).limit(1);
    expect(c.currentStatus).toBe("received");
    expect(c.sourceChannel).toBe("web_portal");
    const ref = c.referenceNumber;

    // 2. INWARD CLERK registers after verifying metadata
    withRole(ROLES.INWARD_CLERK);
    await confirmRegistration(
      prev,
      makeFormData({ caseId: c.id, priority: "high", category: "Police", district: "Central" })
    );
    expect(await status(c.id)).toBe("registered");

    // 3–5. OFFICER reviews, runs AI triage (advisory), then applies suggestions
    withRole(ROLES.GRIEVANCE_OFFICER);
    await beginReview(c.id);
    expect(await status(c.id)).toBe("under_review");

    const before = (await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id)))[0];
    await runTriage(c.id);
    const afterTriage = (await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id)))[0];
    expect(afterTriage.category).toBe(before.category); // AI did not mutate the case
    expect((await db.select().from(aiInferences).where(eq(aiInferences.caseId, c.id))).length).toBeGreaterThan(0);

    await applyTriageSuggestions({ caseId: c.id, category: "Police", priority: "high", urgencyFlag: true });

    // 6–8. OFFICER drafts a forwarding letter, submits, approves
    await saveDraft(
      prev,
      makeFormData({
        caseId: c.id,
        type: "forwarding_letter",
        subject: `Forwarding of grievance ${ref}`,
        body: "Please take necessary action and report back.",
        targetDepartmentId: SEEDED_DEPTS.police,
      })
    );
    const [draft] = await db.select().from(caseCommunications).where(eq(caseCommunications.caseId, c.id));
    expect(draft.approvalState).toBe("draft");

    await submitDraftAction(draft.id);
    await approveDraftAction(draft.id);

    // 9–10. SIGNATORY signs and dispatches → routes the case to the department
    withRole(ROLES.SIGNATORY);
    await signDraftAction(draft.id);
    await dispatchDraftAction(draft.id, "official_email");

    const forwarded = (await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id)))[0];
    expect(forwarded.currentStatus).toBe("forwarded");
    expect(forwarded.closedAt).toBeNull(); // never auto-closes
    expect(forwarded.currentDepartmentId).toBe(SEEDED_DEPTS.police);
    expect(await db.select().from(caseSlaTimers).where(eq(caseSlaTimers.caseId, c.id))).toHaveLength(1);
    expect(await db.select().from(caseAssignments).where(eq(caseAssignments.caseId, c.id))).toHaveLength(1);

    // 11. CITIZEN tracks — sees a public-safe milestone, nothing internal
    const midTrack = await getPublicCase(ref);
    expect(midTrack!.currentMilestone).toBe(CITIZEN_MILESTONE.forwarded);
    expect(JSON.stringify(midTrack)).not.toContain("necessary action"); // letter body never leaks

    // 12–14. DEPARTMENT accepts, posts interim, then final action
    withRole(ROLES.DEPT_NODAL);
    await acceptCase(c.id);
    expect(await status(c.id)).toBe("awaiting_dept_response");

    const interim = new FormData();
    interim.append("caseId", c.id);
    interim.append("responseType", "interim");
    interim.append("actionTaken", "Complaint forwarded to the station house officer.");
    await postResponse(prev, interim);
    expect(await status(c.id)).toBe("awaiting_dept_response"); // interim doesn't advance

    const final = new FormData();
    final.append("caseId", c.id);
    final.append("responseType", "final");
    final.append("actionTaken", "FIR registered; investigation initiated.");
    await postResponse(prev, final);
    expect(await status(c.id)).toBe("action_received");
    // advisory AI response score recorded
    expect(
      (await db.select().from(aiInferences).where(eq(aiInferences.caseId, c.id))).some(
        (i) => i.type === "response_score"
      )
    ).toBe(true);

    // 15. OFFICER accepts the action and closes with reason + note
    withRole(ROLES.GRIEVANCE_OFFICER);
    await closeCase(
      prev,
      makeFormData({ caseId: c.id, reason: "final_action_accepted", note: "Action accepted; citizen informed." })
    );
    const closed = (await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id)))[0];
    expect(closed.currentStatus).toBe("closed");
    expect(closed.closureReason).toBe("final_action_accepted");
    expect(closed.closedAt).not.toBeNull();

    // 16. CITIZEN tracks final status
    const finalTrack = await getPublicCase(ref);
    expect(finalTrack!.currentMilestone).toBe(CITIZEN_MILESTONE.closed);

    // 17. Full audit trail with all three actor types present
    const audits = await db.select().from(auditEvents).where(eq(auditEvents.caseId, c.id));
    const actors = new Set(audits.map((a) => a.actorType));
    expect(actors.has("human")).toBe(true); // registration, dispatch, close…
    expect(actors.has("machine")).toBe(true); // AI triage / score
    expect(actors.has("system")).toBe(true); // notifications, SLA
    // citizen was notified at each milestone (forwarded, action received, closed)
    expect(
      (await db.select().from(notifications).where(eq(notifications.caseId, c.id))).length
    ).toBeGreaterThanOrEqual(3);
  });
});
