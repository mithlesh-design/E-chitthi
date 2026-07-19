import { notFound } from "next/navigation";
import Link from "next/link";
import {
  getCaseDetail,
  getCaseTimeline,
  getLatestTriage,
  getCaseCommunications,
  getLatestInference,
} from "@/lib/queries";
import { findRelatedCases } from "@/lib/duplicate";
import { getActiveSlaTimer } from "@/lib/sla";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Timeline } from "@/components/timeline";
import { TriagePanel } from "@/components/triage-panel";
import { TranslateButton } from "@/components/translate-button";
import { CaseDecision } from "@/components/case-decision";
import { auth } from "@/auth";
import { can, PERMISSIONS, type Role } from "@/lib/rbac";
import { FileText, PenSquare } from "lucide-react";

export default async function CaseWorkbench({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getCaseDetail(id);
  if (!detail) notFound();

  const { case: c, documents } = detail;
  const [timeline, triage, related, comms, sla, translation, score] = await Promise.all([
    getCaseTimeline(id),
    getLatestTriage(id),
    findRelatedCases(id),
    getCaseCommunications(id),
    getActiveSlaTimer(id),
    getLatestInference(id, "translation"),
    getLatestInference(id, "response_score"),
  ]);
  const session = await auth();
  const role = session?.user?.role as Role | undefined;
  const canClose = can(role, PERMISSIONS.CASE_CLOSE);
  const canReopen = can(role, PERMISSIONS.CASE_TRIAGE);

  const original = documents.find((d) => d.kind === "original");
  const translationOut = translation?.output as
    | { translated: string; detectedLanguage: string; isAlreadyEnglish: boolean }
    | undefined;
  const scoreOut = score?.output as
    | { overall: number; recommendation: string; addressesComplaint: boolean; issues: string[] }
    | undefined;

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-lg font-semibold tabular-nums">{c.referenceNumber}</h1>
          <p className="text-sm text-muted-foreground">
            {c.title ?? "Untitled"} · {c.district ?? "—"} · {c.sourceChannel.replace(/_/g, " ")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/office/cases/${c.id}/correspondence/new`}>
            <Button size="sm" variant="outline">
              <PenSquare /> New correspondence
            </Button>
          </Link>
          <StatusBadge status={c.currentStatus} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main: case summary + timeline (center of the case) */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Complaint</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {c.complaintText ?? "No complaint text captured."}
              </p>

              {translationOut && !translationOut.isAlreadyEnglish ? (
                <div className="rounded-md border border-border bg-muted p-3">
                  <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    English translation · {translationOut.detectedLanguage}
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">
                    {translationOut.translated}
                  </p>
                </div>
              ) : (
                c.complaintText && (
                  <div>
                    <TranslateButton caseId={c.id} />
                  </div>
                )
              )}

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
                <Meta label="Category" value={c.category} />
                <Meta label="Subcategory" value={c.subcategory} />
                <Meta label="Priority" value={c.priority} />
                <Meta label="Language" value={c.language} />
                <Meta label="Urgency flag" value={c.urgencyFlag ? "Yes" : "No"} />
                <Meta label="Received" value={new Date(c.intakeDatetime).toLocaleDateString()} />
              </dl>
              {original && (
                <Link
                  href={original.storageUrl}
                  target="_blank"
                  className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
                >
                  <FileText className="size-4" /> View source document
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <Timeline events={timeline} />
            </CardContent>
          </Card>
        </div>

        {/* Side: triage + related cases */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Triage</CardTitle>
            </CardHeader>
            <CardContent>
              <TriagePanel caseId={c.id} status={c.currentStatus} suggestions={triage} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Case decision</CardTitle>
            </CardHeader>
            <CardContent>
              <CaseDecision
                caseId={c.id}
                status={c.currentStatus}
                canClose={canClose}
                canReopen={canReopen}
              />
            </CardContent>
          </Card>

          {scoreOut && (
            <Card>
              <CardHeader>
                <CardTitle>Response quality (AI)</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Overall</span>
                  <span className="font-medium tabular-nums">
                    {Math.round(scoreOut.overall * 100)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Recommendation</span>
                  <span className="font-medium capitalize">
                    {scoreOut.recommendation.replace(/_/g, " ")}
                  </span>
                </div>
                {scoreOut.issues.length > 0 && (
                  <ul className="mt-1 list-inside list-disc text-muted-foreground">
                    {scoreOut.issues.map((i, k) => (
                      <li key={k}>{i}</li>
                    ))}
                  </ul>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  Advisory only — accept &amp; close is your decision.
                </p>
              </CardContent>
            </Card>
          )}

          {sla && (
            <Card>
              <CardHeader>
                <CardTitle>Department SLA</CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className={`text-sm ${
                    sla.breached || new Date(sla.dueAt) < new Date()
                      ? "text-destructive font-medium"
                      : "text-muted-foreground"
                  }`}
                >
                  {sla.breached || new Date(sla.dueAt) < new Date()
                    ? "Breached — "
                    : "Response due by "}
                  <span className="tabular-nums">{new Date(sla.dueAt).toLocaleString()}</span>
                </p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Correspondence ({comms.length})</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {comms.length === 0 ? (
                <p className="text-sm text-muted-foreground">No letters drafted yet.</p>
              ) : (
                comms.map((m) => (
                  <Link
                    key={m.id}
                    href={`/office/correspondence/${m.id}`}
                    className="flex items-center justify-between rounded-md border border-border p-2 text-sm hover:bg-muted"
                  >
                    <span className="capitalize">{m.type.replace(/_/g, " ")}</span>
                    <span className="text-xs capitalize text-muted-foreground">
                      {m.approvalState.replace(/_/g, " ")}
                    </span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Related cases ({related.length})</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {related.length === 0 ? (
                <p className="text-sm text-muted-foreground">No related cases found.</p>
              ) : (
                related.map((r) => (
                  <Link
                    key={r.id}
                    href={`/office/cases/${r.id}`}
                    className="flex items-center justify-between rounded-md border border-border p-2 text-sm hover:bg-muted"
                  >
                    <span className="font-mono text-xs tabular-nums">{r.referenceNumber}</span>
                    <span className="text-xs text-muted-foreground">{r.reason}</span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="capitalize">{value ?? "—"}</dd>
    </div>
  );
}
