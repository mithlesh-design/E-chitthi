import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { getCaseDetail, getCaseResponses } from "@/lib/queries";
import { getActiveSlaTimer } from "@/lib/sla";
import { DepartmentCaseActions } from "@/components/department-case-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { FileText, TimerReset } from "lucide-react";

export default async function DeptCaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const departmentId = session?.user?.departmentId ?? null;

  const detail = await getCaseDetail(id);
  if (!detail) notFound();
  // department users only see their own assigned cases; never internal notes/AI
  if (!departmentId || detail.case.currentDepartmentId !== departmentId) redirect("/dept");

  const { case: c, documents } = detail;
  const [responses, timer] = await Promise.all([getCaseResponses(id), getActiveSlaTimer(id)]);
  const original = documents.find((d) => d.kind === "original");

  const overdue = timer && !timer.breached && new Date(timer.dueAt) < new Date();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-lg font-semibold tabular-nums">{c.referenceNumber}</h1>
          <p className="text-sm text-muted-foreground">
            {c.title ?? "Untitled"} · {c.category ?? "—"} · {c.district ?? "—"}
          </p>
        </div>
        <StatusBadge status={c.currentStatus} />
      </div>

      {timer && (
        <div
          className={`flex items-center gap-2 rounded-md border p-3 text-sm ${
            timer.breached || overdue
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-border bg-muted"
          }`}
        >
          <TimerReset className="size-4 shrink-0" />
          {timer.breached || overdue ? "SLA breached · " : "Response due by "}
          <span className="tabular-nums font-medium">{new Date(timer.dueAt).toLocaleString()}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Complaint</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {c.complaintText ?? "No complaint text."}
          </p>
          {original && (
            <Link
              href={original.storageUrl}
              target="_blank"
              className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <FileText className="size-4" /> View forwarded document
            </Link>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Action</CardTitle>
        </CardHeader>
        <CardContent>
          <DepartmentCaseActions caseId={c.id} status={c.currentStatus} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Response history ({responses.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {responses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No responses posted yet.</p>
          ) : (
            responses.map((r) => (
              <div key={r.id} className="rounded-md border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {r.responseType}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {new Date(r.submittedAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm">{r.actionTaken}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
