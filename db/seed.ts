import "dotenv/config";
import { hash } from "bcryptjs";
import { db } from "./client";
import { roles, users, departments } from "./schema";
import { ROLES, ROLE_PERMISSIONS } from "../lib/rbac";

/* Seeds roles (with permission sets), a couple of departments, and one demo
   user per office role so you can sign in immediately after provisioning. */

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
  await db
    .insert(departments)
    .values([
      { name: "Police Department", code: "POL", district: "Central", portalEnabled: true },
      { name: "Municipal Corporation", code: "MUN", district: "Central", portalEnabled: true },
    ])
    .onConflictDoNothing();

  console.log("Seeding demo officer…");
  const officerRoleId = roleByName.get(ROLES.GRIEVANCE_OFFICER);
  if (officerRoleId) {
    await db
      .insert(users)
      .values({
        name: "Demo Officer",
        email: "officer@echitthi.gov",
        passwordHash: await hash("password123", 10),
        userType: "internal",
        roleId: officerRoleId,
      })
      .onConflictDoNothing();
  }

  console.log("Done. Login: officer@echitthi.gov / password123");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
