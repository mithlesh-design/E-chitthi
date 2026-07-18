import { auth } from "@/auth";
import { can, type Permission, type Role } from "@/lib/rbac";

export type Actor = { id: string; role?: Role; departmentId?: string | null };

/* Server-side permission gate for actions and pages. Throws if the current
   user lacks the permission — the last line of defense behind route guards. */
export async function requirePermission(permission: Permission): Promise<Actor> {
  const session = await auth();
  const role = session?.user?.role as Role | undefined;
  if (!session?.user?.id || !can(role, permission)) {
    throw new Error("Not authorized");
  }
  return { id: session.user.id, role, departmentId: session.user.departmentId ?? null };
}
