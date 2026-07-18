import Link from "next/link";
import { getPublicCase } from "@/lib/citizen";
import { CITIZEN_MILESTONE, type CaseStatus } from "@/lib/case-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CitizenCaseActions } from "@/components/citizen-case-actions";
import { Search, CheckCircle2, Circle } from "lucide-react";

const MILESTONE_ORDER: CaseStatus[] = [
  "received",
  "registered",
  "under_review",
  "forwarded",
  "awaiting_dept_response",
  "action_received",
  "closed",
];

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const found = ref ? await getPublicCase(ref) : null;
  const reachedIdx = found ? MILESTONE_ORDER.indexOf(found.status) : -1;

  return (
    <main className="min-h-dvh">
      <header className="flex h-14 items-center justify-between border-b border-border px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            ई
          </span>
          <span className="font-semibold">E-Chitthi</span>
        </Link>
        <Link href="/submit">
          <Button variant="outline" size="sm">
            Submit a grievance
          </Button>
        </Link>
      </header>

      <div className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Track your grievance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter your grievance ID to see the latest status.
        </p>

        <form method="get" className="mt-6 flex gap-2">
          <Input
            name="ref"
            defaultValue={ref ?? ""}
            placeholder="e.g. GRV/2026/000001"
            className="font-mono"
            aria-label="Grievance ID"
          />
          <Button type="submit">
            <Search /> Track
          </Button>
        </form>

        {ref && !found && (
          <p className="mt-6 rounded-md border border-border bg-muted p-4 text-sm text-muted-foreground">
            No grievance found for <span className="font-mono">{ref}</span>. Check the ID and try
            again.
          </p>
        )}

        {found && (
          <div className="mt-8 flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="font-mono tabular-nums">{found.referenceNumber}</CardTitle>
                <p className="text-sm text-muted-foreground">{found.subject ?? "Grievance"}</p>
              </CardHeader>
              <CardContent>
                <div className="mb-4 rounded-md bg-muted p-3 text-sm">
                  Current status: <span className="font-medium">{found.currentMilestone}</span>
                </div>
                <ol className="flex flex-col gap-3">
                  {MILESTONE_ORDER.map((status, i) => {
                    const reached = reachedIdx >= i && reachedIdx >= 0;
                    return (
                      <li key={status} className="flex items-center gap-3">
                        {reached ? (
                          <CheckCircle2 className="size-5 text-success" />
                        ) : (
                          <Circle className="size-5 text-muted-foreground" />
                        )}
                        <span className={reached ? "text-sm font-medium" : "text-sm text-muted-foreground"}>
                          {CITIZEN_MILESTONE[status]}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Respond</CardTitle>
              </CardHeader>
              <CardContent>
                <CitizenCaseActions refNumber={found.referenceNumber} closed={found.status === "closed"} />
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}
