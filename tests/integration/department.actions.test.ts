import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases, caseResponses } from "@/db/schema";
import { acceptCase, postResponse } from "@/app/actions/department";
import { ROLES } from "@/lib/rbac";
import { withRole } from "../setup.integration";
import { makeCase } from "../helpers/factories";
import { SEEDED_DEPTS } from "../helpers/db";

describe("department portal (#4)", () => {
  it("accepts a forwarded case (forwarded → awaiting_dept_response)", async () => {
    const c = await makeCase({ currentStatus: "forwarded", currentDepartmentId: SEEDED_DEPTS.police });
    withRole(ROLES.DEPT_NODAL);
    await acceptCase(c.id);
    const [after] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(after.currentStatus).toBe("awaiting_dept_response");
  });

  it("cannot act on a case assigned to another department", async () => {
    const c = await makeCase({ currentStatus: "forwarded", currentDepartmentId: SEEDED_DEPTS.municipal });
    withRole(ROLES.DEPT_NODAL); // seeded nodal belongs to Police
    await expect(acceptCase(c.id)).rejects.toThrow(/not assigned to your department/);
  });

  it("cannot report without an action note", async () => {
    const c = await makeCase({
      currentStatus: "awaiting_dept_response",
      currentDepartmentId: SEEDED_DEPTS.police,
    });
    withRole(ROLES.DEPT_NODAL);
    const fd = new FormData();
    fd.append("caseId", c.id);
    fd.append("responseType", "interim");
    fd.append("actionTaken", "");
    const res = await postResponse({ error: null }, fd);
    expect(res.error).toBeTruthy();
    expect(await db.select().from(caseResponses).where(eq(caseResponses.caseId, c.id))).toHaveLength(0);
  });

  it("a final response advances the case to action_received", async () => {
    const c = await makeCase({
      currentStatus: "awaiting_dept_response",
      currentDepartmentId: SEEDED_DEPTS.police,
    });
    withRole(ROLES.DEPT_NODAL);
    const fd = new FormData();
    fd.append("caseId", c.id);
    fd.append("responseType", "final");
    fd.append("actionTaken", "FIR registered and investigation opened.");
    const res = await postResponse({ error: null }, fd);
    expect(res.error).toBeNull();

    const [after] = await db.select().from(grievanceCases).where(eq(grievanceCases.id, c.id));
    expect(after.currentStatus).toBe("action_received");
    expect(await db.select().from(caseResponses).where(eq(caseResponses.caseId, c.id))).toHaveLength(1);
  });
});
