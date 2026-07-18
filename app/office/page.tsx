import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import type { CaseStatus } from "@/lib/case-status";
import { Clock, Inbox, ShieldAlert, TimerReset } from "lucide-react";

/* Dashboard shell. KPI tiles + a role-based work queue. Data is placeholder
   until the case service and DB are wired (M2+); the layout, tokens, and
   queue structure are the deliverable here. */

const KPIS = [
  { label: "New today", value: "0", icon: Inbox, hint: "awaiting registration" },
  { label: "In my queue", value: "0", icon: Clock, hint: "assigned to you" },
  { label: "SLA at risk", value: "0", icon: TimerReset, hint: "due < 24h" },
  { label: "Escalated", value: "0", icon: ShieldAlert, hint: "needs attention" },
];

type Row = {
  ref: string;
  subject: string;
  district: string;
  status: CaseStatus;
  updated: string;
};

const SAMPLE: Row[] = [];

export default function OfficeDashboard() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Work queues and grievance status at a glance.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KPIS.map((kpi) => (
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
          <CardTitle>Case queue</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Reference</th>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">District</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {SAMPLE.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">
                      No cases yet. Provision the database and register the first grievance to
                      populate this queue.
                    </td>
                  </tr>
                ) : (
                  SAMPLE.map((row) => (
                    <tr
                      key={row.ref}
                      className="border-b border-border transition-colors hover:bg-muted"
                    >
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{row.ref}</td>
                      <td className="px-5 py-3">{row.subject}</td>
                      <td className="px-5 py-3">{row.district}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-5 py-3 tabular-nums text-muted-foreground">{row.updated}</td>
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
