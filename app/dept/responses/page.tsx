import Link from "next/link";
import { auth } from "@/auth";
import { getDepartmentResponses } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DeptResponses() {
  const session = await auth();
  const departmentId = session?.user?.departmentId ?? null;
  const responses = departmentId ? await getDepartmentResponses(departmentId) : [];

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Responses</h1>
        <p className="text-sm text-muted-foreground">Action reports your department has submitted.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Submitted ({responses.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {responses.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No responses submitted yet.</p>
          ) : (
            responses.map((r) => (
              <Link
                key={r.id}
                href={`/dept/cases/${r.caseId}`}
                className="rounded-md border border-border p-3 hover:bg-muted"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {r.responseType}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {new Date(r.submittedAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm">{r.actionTaken}</p>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
