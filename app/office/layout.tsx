import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Sidebar } from "@/components/sidebar";
import { AppHeader } from "@/components/app-header";
import { OFFICE_NAV } from "@/lib/nav";
import { can, type Role } from "@/lib/rbac";

export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const role = session.user.role as Role | undefined;
  const items = OFFICE_NAV.filter((i) => !i.requires || can(role, i.requires));

  return (
    <div className="flex min-h-dvh">
      <Sidebar items={items} title="Office navigation" />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader name={session.user.name} role={role} area="Office workspace" />
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </div>
  );
}
