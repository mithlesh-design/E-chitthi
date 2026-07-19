import Link from "next/link";
import { getCasesByStatus } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default async function RegistrationQueue() {
  const cases = await getCasesByStatus("received");

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Registration queue</h1>
          <p className="text-sm text-muted-foreground">
            Raw intakes awaiting metadata verification and registration.
          </p>
        </div>
        <Link href="/office/intake">
          <Button size="sm">
            <Plus /> New intake
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Received ({cases.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Reference</th>
                  <th className="px-6 py-4 font-medium">Subject</th>
                  <th className="px-6 py-4 font-medium">Source</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium" />
                </tr>
              </thead>
              <tbody>
                {cases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">
                      Nothing awaiting registration.
                    </td>
                  </tr>
                ) : (
                  cases.map((c) => (
                    <tr key={c.id} className="border-b border-border hover:bg-muted">
                      <td className="px-6 py-4 font-mono text-xs tabular-nums">{c.referenceNumber}</td>
                      <td className="px-6 py-4">{c.title ?? "—"}</td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {c.sourceChannel.replace(/_/g, " ")}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={c.currentStatus} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link href={`/office/registration/${c.id}`}>
                          <Button variant="outline" size="sm">
                            Verify & register
                          </Button>
                        </Link>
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
