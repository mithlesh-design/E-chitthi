import Link from "next/link";
import { getTrackedCases } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";

function slaLabel(sla: { dueAt: Date; breached: boolean } | null): {
  text: string;
  cls: string;
} {
  if (!sla) return { text: "No SLA", cls: "text-muted-foreground" };
  const now = Date.now();
  const due = new Date(sla.dueAt).getTime();
  if (sla.breached || due < now) return { text: "Breached", cls: "text-destructive font-medium" };
  const hoursLeft = (due - now) / 3600_000;
  if (hoursLeft < 24) return { text: "Due soon", cls: "text-warning font-medium" };
  return { text: "On time", cls: "text-success" };
}

export default async function TrackingPage() {
  const cases = await getTrackedCases();

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Department tracking</h1>
        <p className="text-sm text-muted-foreground">
          Cases forwarded to departments, with live SLA status. The follow-up visibility layer.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Forwarded &amp; awaiting ({cases.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Reference</th>
                  <th className="px-6 py-4 font-medium">Subject</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium">SLA</th>
                  <th className="px-6 py-4 font-medium">Due</th>
                </tr>
              </thead>
              <tbody>
                {cases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">
                      Nothing currently with departments.
                    </td>
                  </tr>
                ) : (
                  cases.map((c) => {
                    const sla = slaLabel(c.sla);
                    return (
                      <tr key={c.id} className="border-b border-border hover:bg-muted">
                        <td className="px-6 py-4">
                          <Link
                            href={`/office/cases/${c.id}`}
                            className="font-mono text-xs tabular-nums text-primary hover:underline"
                          >
                            {c.referenceNumber}
                          </Link>
                        </td>
                        <td className="px-6 py-4">{c.title ?? "—"}</td>
                        <td className="px-6 py-4">
                          <StatusBadge status={c.currentStatus} />
                        </td>
                        <td className={`px-6 py-4 ${sla.cls}`}>{sla.text}</td>
                        <td className="px-6 py-4 tabular-nums text-muted-foreground">
                          {c.sla ? new Date(c.sla.dueAt).toLocaleDateString() : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
