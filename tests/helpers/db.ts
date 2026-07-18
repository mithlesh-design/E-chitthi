import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { roles, departments, users, slaConfigs, escalationRules } from "@/db/schema";
import { ROLES, ROLE_PERMISSIONS, type Role } from "@/lib/rbac";

/* All tables, truncated between tests. CASCADE handles FK order. */
const ALL_TABLES = [
  "roles",
  "departments",
  "users",
  "citizens",
  "case_groups",
  "grievance_cases",
  "case_documents",
  "templates",
  "case_communications",
  "case_status_history",
  "case_assignments",
  "case_actions",
  "case_responses",
  "sla_configs",
  "escalation_rules",
  "case_sla_timers",
  "notifications",
  "audit_events",
  "ai_inferences",
];

export type SeededUser = { id: string; departmentId: string | null };

// Populated by seedBaseline; read by withRole() in setup.integration.ts.
export const SEEDED_USERS: Record<Role, SeededUser> = {} as Record<Role, SeededUser>;
export const SEEDED_DEPTS: { police: string; municipal: string } = { police: "", municipal: "" };

export async function resetDb(): Promise<void> {
  await db.execute(
    sql.raw(`TRUNCATE ${ALL_TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`)
  );
}

export async function seedBaseline(): Promise<void> {
  // roles
  const roleRows = await db
    .insert(roles)
    .values(
      Object.values(ROLES).map((name) => ({
        name,
        description: name,
        permissions: ROLE_PERMISSIONS[name],
      }))
    )
    .returning({ id: roles.id, name: roles.name });
  const roleId = new Map(roleRows.map((r) => [r.name, r.id]));

  // departments
  const deptRows = await db
    .insert(departments)
    .values([
      { name: "Police Department", code: "POL", district: "Central", portalEnabled: true },
      { name: "Municipal Corporation", code: "MUN", district: "Central", portalEnabled: true },
    ])
    .returning({ id: departments.id, code: departments.code });
  SEEDED_DEPTS.police = deptRows.find((d) => d.code === "POL")!.id;
  SEEDED_DEPTS.municipal = deptRows.find((d) => d.code === "MUN")!.id;

  // sla configs + one escalation rule on the default config
  const slaRows = await db
    .insert(slaConfigs)
    .values([
      { departmentId: null, priority: "urgent", durationHours: 48 },
      { departmentId: null, priority: "high", durationHours: 120 },
      { departmentId: null, priority: null, durationHours: 168 },
    ])
    .returning({ id: slaConfigs.id, priority: slaConfigs.priority });
  const defaultSla = slaRows.find((s) => s.priority === null)!;
  await db.insert(escalationRules).values({
    slaConfigId: defaultSla.id,
    level: 1,
    thresholdHours: 168,
    action: "notify_leadership",
  });

  // one user per role (password unused — auth is mocked); dept roles linked to Police
  const deptRoles: Role[] = [ROLES.DEPT_NODAL, ROLES.DEPT_HANDLER];
  const userValues = Object.values(ROLES).map((name) => ({
    name: `Test ${name}`,
    email: `${name}@test.local`,
    passwordHash: "not-used-auth-is-mocked",
    userType: (deptRoles.includes(name) ? "department" : "internal") as "department" | "internal",
    roleId: roleId.get(name)!,
    departmentId: deptRoles.includes(name) ? SEEDED_DEPTS.police : null,
  }));
  const userRows = await db
    .insert(users)
    .values(userValues)
    .returning({ id: users.id, departmentId: users.departmentId, roleId: users.roleId });

  const roleNameById = new Map(roleRows.map((r) => [r.id, r.name as Role]));
  for (const u of userRows) {
    const roleName = roleNameById.get(u.roleId!)!;
    SEEDED_USERS[roleName] = { id: u.id, departmentId: u.departmentId };
  }
}

export async function closePool(): Promise<void> {
  await (db as unknown as { $client: { end: () => Promise<void> } }).$client.end();
}
