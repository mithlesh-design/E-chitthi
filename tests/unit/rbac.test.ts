import { describe, it, expect } from "vitest";
import { can, homeAreaForRole, ROLES, ROLE_PERMISSIONS, PERMISSIONS } from "@/lib/rbac";

describe("rbac", () => {
  it("grants a permission a role has and denies one it lacks", () => {
    expect(can(ROLES.GRIEVANCE_OFFICER, PERMISSIONS.ROUTE_APPROVE)).toBe(true);
    expect(can(ROLES.GRIEVANCE_OFFICER, PERMISSIONS.DISPATCH_SIGN)).toBe(false);
    expect(can(ROLES.SIGNATORY, PERMISSIONS.DISPATCH_SIGN)).toBe(true);
  });

  it("denies for undefined role", () => {
    expect(can(undefined, PERMISSIONS.CASE_VIEW)).toBe(false);
  });

  it("only the signatory can sign/dispatch", () => {
    const signers = Object.values(ROLES).filter((r) => can(r, PERMISSIONS.DISPATCH_SIGN));
    expect(signers).toEqual([ROLES.SIGNATORY]);
  });

  it("routes department roles to the dept area, others to office", () => {
    expect(homeAreaForRole(ROLES.DEPT_NODAL)).toBe("dept");
    expect(homeAreaForRole(ROLES.DEPT_HANDLER)).toBe("dept");
    expect(homeAreaForRole(ROLES.GRIEVANCE_OFFICER)).toBe("office");
  });

  it("every role has an entry in the permission matrix", () => {
    for (const role of Object.values(ROLES)) {
      expect(Array.isArray(ROLE_PERMISSIONS[role])).toBe(true);
    }
  });
});
