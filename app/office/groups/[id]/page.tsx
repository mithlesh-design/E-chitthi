import { notFound } from "next/navigation";
import Link from "next/link";
import { getGroupDetail } from "@/lib/groups";
import { getActiveDepartments } from "@/lib/queries";
import { BatchForward } from "@/components/batch-forward";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";

export default async function GroupDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, departments] = await Promise.all([getGroupDetail(id), getActiveDepartments()]);
  if (!detail) notFound();
  const { group, members } = detail;

  const routable = members.filter(
    (m) => m.currentStatus === "registered" || m.currentStatus === "under_review"
  );

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">{group.title}</h1>
        <p className="text-sm text-muted-foreground">
          {group.category ?? "Grouped grievances"} · {members.length} cases
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Reference</th>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-b border-border hover:bg-muted">
                    <td className="px-5 py-3">
                      <Link
                        href={`/office/cases/${m.id}`}
                        className="font-mono text-xs tabular-nums text-primary hover:underline"
                      >
                        {m.referenceNumber}
                      </Link>
                    </td>
                    <td className="px-5 py-3">{m.title ?? "—"}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={m.currentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Batch forward ({routable.length} routable)</CardTitle>
        </CardHeader>
        <CardContent>
          {routable.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              All cases in this group have already been forwarded.
            </p>
          ) : (
            <BatchForward groupId={group.id} departments={departments} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
