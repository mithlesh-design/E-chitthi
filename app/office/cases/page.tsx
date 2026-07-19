import Link from "next/link";
import { getOpenQueue } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";

const PRIORITY_STYLE: Record<string, string> = {
  urgent: "text-destructive font-medium",
  high: "text-warning font-medium",
  normal: "text-muted-foreground",
  low: "text-muted-foreground",
};

export default async function CaseQueue() {
  const cases = await getOpenQueue();

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Case queue</h1>
        <p className="text-sm text-muted-foreground">All open grievances, most recently updated first.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Open cases ({cases.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Reference</th>
                  <th className="px-6 py-4 font-medium">Subject</th>
                  <th className="px-6 py-4 font-medium">Category</th>
                  <th className="px-6 py-4 font-medium">Priority</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {cases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">
                      No open cases.
                    </td>
                  </tr>
                ) : (
                  cases.map((c) => (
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
                      <td className="px-6 py-4 text-muted-foreground">{c.category ?? "—"}</td>
                      <td className={`px-6 py-4 capitalize ${PRIORITY_STYLE[c.priority]}`}>
                        {c.priority}
                      </td>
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
