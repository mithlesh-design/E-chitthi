import "dotenv/config";
import { hash } from "bcryptjs";
import { db } from "./client";
import { roles, users, departments, slaConfigs, escalationRules } from "./schema";
import { ROLES, ROLE_PERMISSIONS } from "../lib/rbac";

/* Seeds roles, departments, SLA configs, escalation rules, and demo users
   (an office grievance officer, a signatory, and a department nodal officer)
   so the full intake → dispatch → department → SLA loop is exercisable. */

async function main() {
  console.log("Seeding roles…");
  const roleRows = await db
    .insert(roles)
    .values(
      Object.values(ROLES).map((name) => ({
        name,
        description: name.replace(/_/g, " "),
        permissions: ROLE_PERMISSIONS[name],
      }))
    )
    .onConflictDoNothing()
    .returning();
  const roleByName = new Map(roleRows.map((r) => [r.name, r.id]));

  console.log("Seeding departments…");
  const deptRows = await db
    .insert(departments)
    .values([
      { name: "Police Department", code: "POL", district: "Central", portalEnabled: true },
      { name: "Municipal Corporation", code: "MUN", district: "Central", portalEnabled: true },
    ])
    .onConflictDoNothing()
    .returning();
  const policeId = deptRows.find((d) => d.code === "POL")?.id;

  console.log("Seeding SLA configs + escalation…");
  const slaRows = await db
    .insert(slaConfigs)
    .values([
      { departmentId: null, priority: "urgent", durationHours: 48 },
      { departmentId: null, priority: "high", durationHours: 120 },
      { departmentId: null, priority: null, durationHours: 168 },
    ])
    .onConflictDoNothing()
    .returning();
  const defaultSla = slaRows.find((s) => s.priority === null);
  if (defaultSla) {
    await db
      .insert(escalationRules)
      .values({ slaConfigId: defaultSla.id, level: 1, thresholdHours: 168, action: "notify_leadership" })
      .onConflictDoNothing();
  }

  console.log("Seeding demo users…");
  const pw = await hash("password123", 10);
  const officerRoleId = roleByName.get(ROLES.GRIEVANCE_OFFICER);
  const signatoryRoleId = roleByName.get(ROLES.SIGNATORY);
  const nodalRoleId = roleByName.get(ROLES.DEPT_NODAL);

  const demo: (typeof users.$inferInsert)[] = [];
  if (officerRoleId)
    demo.push({ name: "Demo Officer", email: "officer@echitthi.gov", passwordHash: pw, userType: "internal", roleId: officerRoleId });
  if (signatoryRoleId)
    demo.push({ name: "Demo Signatory", email: "signatory@echitthi.gov", passwordHash: pw, userType: "internal", roleId: signatoryRoleId });
  if (nodalRoleId && policeId)
    demo.push({ name: "Police Nodal Officer", email: "police@echitthi.gov", passwordHash: pw, userType: "department", roleId: nodalRoleId, departmentId: policeId });

  if (demo.length) await db.insert(users).values(demo).onConflictDoNothing();

  console.log("Done. Logins (password123):");
  console.log("  officer@echitthi.gov     — grievance officer");
  console.log("  signatory@echitthi.gov   — signatory");
  console.log("  police@echitthi.gov      — department nodal officer");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
