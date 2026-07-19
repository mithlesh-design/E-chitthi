import {
  getKpis,
  getStatusDistribution,
  getCategoryDistribution,
  getMonthlyIntake,
  getDepartmentResponsiveness,
} from "@/lib/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarList } from "@/components/bar-list";
import { Download } from "lucide-react";

export default async function AnalyticsPage() {
  const [kpis, status, category, monthly, responsiveness] = await Promise.all([
    getKpis(),
    getStatusDistribution(),
    getCategoryDistribution(),
    getMonthlyIntake(),
    getDepartmentResponsiveness(),
  ]);

  const tiles = [
    { label: "Total grievances", value: kpis.total },
    { label: "Open", value: kpis.open },
    { label: "Closed", value: kpis.closed },
    { label: "SLA breaches", value: kpis.breached },
  ];

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Analytics</h1>
          <p className="text-sm text-muted-foreground">Operational overview and department responsiveness.</p>
        </div>
        <a href="/api/export/cases" download>
          <Button size="sm" variant="outline">
            <Download /> Export CSV
          </Button>
        </a>
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label}>
            <CardContent className="p-5">
              <div className="text-sm text-muted-foreground">{t.label}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</div>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>By status</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList data={status} status />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top categories</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList data={category} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Intake by month</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList data={monthly} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Department responsiveness</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-6 py-4 font-medium">Department</th>
                    <th className="px-6 py-4 font-medium text-right">Assigned</th>
                    <th className="px-6 py-4 font-medium text-right">Responded</th>
                    <th className="px-6 py-4 font-medium text-right">Breached</th>
                  </tr>
                </thead>
                <tbody>
                  {responsiveness.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">
                        No forwarded cases yet.
                      </td>
                    </tr>
                  ) : (
                    responsiveness.map((d) => (
                      <tr key={d.name} className="border-b border-border">
                        <td className="px-6 py-4">{d.name}</td>
                        <td className="px-6 py-4 text-right tabular-nums">{d.assigned}</td>
                        <td className="px-6 py-4 text-right tabular-nums text-success">{d.responded}</td>
                        <td
                          className={`px-6 py-4 text-right tabular-nums ${d.breached > 0 ? "text-destructive font-medium" : ""}`}
                        >
                          {d.breached}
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
    </div>
  );
}
