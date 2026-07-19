import Link from "next/link";
import { suggestClusters } from "@/lib/clustering";
import { getGroups } from "@/lib/groups";
import { CreateGroupForm } from "@/components/create-group-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ClustersPage() {
  const [clusters, groups] = await Promise.all([suggestClusters(), getGroups()]);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Clusters &amp; groups</h1>
        <p className="text-sm text-muted-foreground">
          Repeated complaints on the same theme, grouped for bulk handling. Confirm a cluster to
          create a group, then batch-forward with one covering letter.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Suggested clusters ({clusters.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {clusters.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No clusters right now. Clusters appear when ≥2 open cases share a category.
            </p>
          ) : (
            clusters.map((c) => (
              <div key={c.key} className="rounded-md border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium capitalize">
                      {c.category}
                      {c.district && (
                        <span className="text-muted-foreground"> · {c.district}</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {c.size} cases · {c.sampleTitles.slice(0, 2).join("; ") || "—"}
                    </div>
                  </div>
                  <CreateGroupForm category={c.category} district={c.district} caseIds={c.caseIds} />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Groups ({groups.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Title</th>
                  <th className="px-6 py-4 font-medium">Category</th>
                  <th className="px-6 py-4 font-medium text-right">Cases</th>
                  <th className="px-6 py-4 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {groups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">
                      No groups yet.
                    </td>
                  </tr>
                ) : (
                  groups.map((g) => (
                    <tr key={g.id} className="border-b border-border hover:bg-muted">
                      <td className="px-6 py-4">
                        <Link href={`/office/groups/${g.id}`} className="text-primary hover:underline">
                          {g.title}
                        </Link>
                      </td>
                      <td className="px-6 py-4 capitalize text-muted-foreground">{g.category ?? "—"}</td>
                      <td className="px-6 py-4 text-right tabular-nums">{g.size}</td>
                      <td className="px-6 py-4 tabular-nums text-muted-foreground">
                        {new Date(g.createdAt).toLocaleDateString()}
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
