import { signOutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";

const ROLE_LABELS: Record<string, string> = {
  citizen_support_operator: "Citizen Support",
  inward_clerk: "Inward Clerk",
  grievance_assistant: "Grievance Assistant",
  public_grievance_officer: "Grievance Officer",
  section_officer: "Section Officer",
  signatory: "Signatory",
  office_admin: "Office Admin",
  leadership: "Leadership",
  dept_nodal_officer: "Nodal Officer",
  dept_case_handler: "Case Handler",
};

export function AppHeader({
  name,
  role,
  area,
}: {
  name?: string | null;
  role?: string;
  area: string;
}) {
  return (
    <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-border bg-card px-6">
      <div className="text-sm font-medium text-muted-foreground">{area}</div>
      <div className="flex items-center gap-4">
        <div className="text-right">
          <div className="text-sm font-medium leading-tight">{name ?? "Signed in"}</div>
          <div className="text-xs text-muted-foreground">{role ? ROLE_LABELS[role] ?? role : ""}</div>
        </div>
        <form action={signOutAction}>
          <Button variant="ghost" size="icon" type="submit" aria-label="Sign out">
            <LogOut />
          </Button>
        </form>
      </div>
    </header>
  );
}
