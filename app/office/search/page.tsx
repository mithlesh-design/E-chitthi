import Link from "next/link";
import { searchGrievances } from "@/lib/search";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const results = q ? await searchGrievances(q) : [];

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Search</h1>
        <p className="text-sm text-muted-foreground">
          Grievance ID, subject, complaint text, complainant name, or mobile.
        </p>
      </div>

      <form method="get" className="flex gap-2">
        <Input name="q" defaultValue={q ?? ""} placeholder="Search grievances…" aria-label="Search query" />
        <Button type="submit">
          <Search /> Search
        </Button>
      </form>

      {q && (
        <Card>
          <CardHeader>
            <CardTitle>Results ({results.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-6 py-4 font-medium">Reference</th>
                    <th className="px-6 py-4 font-medium">Subject</th>
                    <th className="px-6 py-4 font-medium">Complainant</th>
                    <th className="px-6 py-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">
                        No matches for &ldquo;{q}&rdquo;.
                      </td>
                    </tr>
                  ) : (
                    results.map((r) => (
                      <tr key={r.id} className="border-b border-border hover:bg-muted">
                        <td className="px-6 py-4">
                          <Link
                            href={`/office/cases/${r.id}`}
                            className="font-mono text-xs tabular-nums text-primary hover:underline"
                          >
                            {r.referenceNumber}
                          </Link>
                        </td>
                        <td className="px-6 py-4">{r.title ?? "—"}</td>
                        <td className="px-6 py-4 text-muted-foreground">{r.citizenName ?? "—"}</td>
                        <td className="px-6 py-4">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
