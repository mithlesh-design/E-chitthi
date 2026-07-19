import Link from "next/link";
import { getDispatchLog } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DispatchLog() {
  const items = await getDispatchLog();

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Dispatch log</h1>
        <p className="text-sm text-muted-foreground">
          Immutable record of every signed communication sent out.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dispatched ({items.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Type</th>
                  <th className="px-6 py-4 font-medium">Subject</th>
                  <th className="px-6 py-4 font-medium">Channel</th>
                  <th className="px-6 py-4 font-medium">Dispatched</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-muted-foreground">
                      Nothing dispatched yet.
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
                      <td className="px-6 py-4 capitalize text-muted-foreground">
                        {c.channel?.replace(/_/g, " ") ?? "—"}
                      </td>
                      <td className="px-6 py-4 tabular-nums text-muted-foreground">
                        {c.dispatchedAt ? new Date(c.dispatchedAt).toLocaleString() : "—"}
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
