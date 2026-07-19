import Link from "next/link";
import { getPendingCorrespondence } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATE_STYLE: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  pending_approval: "bg-warning/15 text-warning",
  approved: "bg-secondary/15 text-secondary",
  signed: "bg-primary/15 text-primary",
  rejected: "bg-destructive/15 text-destructive",
};

export default async function CorrespondenceQueue() {
  const items = await getPendingCorrespondence();

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Correspondence</h1>
        <p className="text-sm text-muted-foreground">Drafts moving through approval and signature.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>In progress ({items.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Type</th>
                  <th className="px-6 py-4 font-medium">Subject</th>
                  <th className="px-6 py-4 font-medium">State</th>
                  <th className="px-6 py-4 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-muted-foreground">
                      Nothing in progress.
                    </td>
                  </tr>
                ) : (
                  items.map((c) => (
                    <tr key={c.id} className="border-b border-border hover:bg-muted">
                      <td className="px-6 py-4 capitalize">
                        <Link href={`/office/correspondence/${c.id}`} className="text-primary hover:underline">
                          {c.type.replace(/_/g, " ")}
                        </Link>
                      </td>
                      <td className="px-6 py-4">{c.subject ?? "—"}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATE_STYLE[c.approvalState] ?? ""}`}
                        >
                          {c.approvalState.replace(/_/g, " ")}
                        </span>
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
