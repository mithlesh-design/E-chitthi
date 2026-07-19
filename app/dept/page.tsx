import Link from "next/link";
import { auth } from "@/auth";
import { getDepartmentInbox } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";

export default async function DeptInbox() {
  const session = await auth();
  const departmentId = session?.user?.departmentId ?? null;

  if (!departmentId) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>No department linked</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Your account is not linked to a department. Contact the office administrator.
          </CardContent>
        </Card>
      </div>
    );
  }

  const cases = await getDepartmentInbox(departmentId);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Assigned cases</h1>
        <p className="text-sm text-muted-foreground">
          Grievances forwarded to your department. Accept, act, and report back.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Inbox ({cases.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Reference</th>
                  <th className="px-6 py-4 font-medium">Subject</th>
                  <th className="px-6 py-4 font-medium">Priority</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {cases.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-muted-foreground">
                      No cases assigned to your department.
                    </td>
                  </tr>
                ) : (
                  cases.map((c) => (
                    <tr key={c.id} className="border-b border-border hover:bg-muted">
                      <td className="px-6 py-4">
                        <Link
                          href={`/dept/cases/${c.id}`}
                          className="font-mono text-xs tabular-nums text-primary hover:underline"
                        >
                          {c.referenceNumber}
                        </Link>
                      </td>
                      <td className="px-6 py-4">{c.title ?? "—"}</td>
                      <td className="px-6 py-4 capitalize text-muted-foreground">{c.priority}</td>
                      <td className="px-6 py-4">
                        <StatusBadge status={c.currentStatus} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
