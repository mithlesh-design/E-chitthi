import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, caseGroups, caseSlaTimers } from "@/db/schema";
import { createGroupAction, batchForwardAction } from "@/app/actions/groups";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase } from "../helpers/factories";
import { SEEDED_DEPTS } from "../helpers/db";

describe("clustering → group → batch forward", () => {
  it("creates a group from confirmed cases and links members", async () => {
    const a = await makeCase({ currentStatus: "under_review", category: "Police" });
    const b = await makeCase({ currentStatus: "under_review", category: "Police" });
    withRole(ROLES.GRIEVANCE_OFFICER);

    const fd = new FormData();
    fd.append("title", "Police cluster");
    fd.append("category", "Police");
    fd.append("caseIds", a.id);
    fd.append("caseIds", b.id);
    await createGroupAction({ error: null }, fd);

    const groups = await db.select().from(caseGroups);
    expect(groups).toHaveLength(1);
    const [ca] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, a.id));
    const [cb] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, b.id));
    expect(ca.groupId).toBe(groups[0].id);
    expect(cb.groupId).toBe(groups[0].id);
  });

  it("batch-forwards every routable member atomically with one covering letter", async () => {
    const a = await makeCase({ currentStatus: "under_review", category: "Police" });
    const b = await makeCase({ currentStatus: "under_review", category: "Police" });
    // group them first
    withRole(ROLES.GRIEVANCE_OFFICER);
    const gfd = new FormData();
    gfd.append("title", "Police cluster");
    gfd.append("category", "Police");
    gfd.append("caseIds", a.id);
    gfd.append("caseIds", b.id);
    await createGroupAction({ error: null }, gfd);
    const [group] = await db.select().from(caseGroups);

    withRole(ROLES.SIGNATORY);
    const bfd = new FormData();
    bfd.append("groupId", group.id);
    bfd.append("targetDepartmentId", SEEDED_DEPTS.police);
    bfd.append("subject", "Common covering letter");
    bfd.append("body", "Batch of grievances forwarded.");
    bfd.append("channel", "dept_portal");
    await batchForwardAction({ error: null }, bfd);

    const cases = await db.select().from(grievanceCases);
    expect(cases.every((c) => c.currentStatus === "forwarded")).toBe(true);
    expect(cases.every((c) => c.currentDepartmentId === SEEDED_DEPTS.police)).toBe(true);
    // each member got its own SLA timer
    expect(await db.select().from(caseSlaTimers)).toHaveLength(2);
    const [g] = await db.select().from(caseGroups).where(eq(caseGroups.id, group.id));
    expect(g.commonLetterId).not.toBeNull();
  });
});
