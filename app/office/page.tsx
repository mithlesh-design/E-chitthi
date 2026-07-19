import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { countCasesByStatus } from "@/lib/case-service";
import { getRecentCases } from "@/lib/queries";
import { Clock, Inbox, Layers, ShieldAlert } from "lucide-react";

export default async function OfficeDashboard() {
  const [counts, recent] = await Promise.all([countCasesByStatus(), getRecentCases(10)]);

  const kpis = [
    { label: "Received", value: counts.received ?? 0, icon: Inbox, hint: "awaiting registration" },
    { label: "Under review", value: counts.under_review ?? 0, icon: Clock, hint: "in triage" },
    { label: "Forwarded", value: counts.forwarded ?? 0, icon: Layers, hint: "with departments" },
    { label: "Reopened", value: counts.reopened ?? 0, icon: ShieldAlert, hint: "needs attention" },
  ];

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Work queues and grievance status at a glance.</p>
        </div>
        <Link href="/office/intake">
          <Button size="sm">New intake</Button>
        </Link>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="flex items-start justify-between p-5">
              <div>
                <div className="text-sm text-muted-foreground">{kpi.label}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">{kpi.value}</div>
                <div className="mt-1 text-xs text-muted-foreground">{kpi.hint}</div>
              </div>
              <kpi.icon className="size-5 text-primary" />
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Recent cases</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Reference</th>
                  <th className="px-6 py-4 font-medium">Subject</th>
                  <th className="px-6 py-4 font-medium">District</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">
                      No cases yet. Create the first intake to populate this queue.
                    </td>
                  </tr>
                ) : (
                  recent.map((c) => (
                    <tr key={c.id} className="border-b border-border hover:bg-muted">
                      <td className="px-6 py-4 font-mono text-xs tabular-nums">{c.referenceNumber}</td>
                      <td className="px-6 py-4">{c.title ?? "—"}</td>
                      <td className="px-6 py-4">{c.district ?? "—"}</td>
                      <td className="px-6 py-4">
                        <StatusBadge status={c.currentStatus} />
                      </td>
                      <td className="px-6 py-4 tabular-nums text-muted-foreground">
                        {new Date(c.updatedAt).toLocaleDateString()}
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
