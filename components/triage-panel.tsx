"use client";

import { useTransition } from "react";
import { beginReview, runTriage, applyTriageSuggestions } from "@/app/actions/triage";
import { Button } from "@/components/ui/button";
import { LOW_CONFIDENCE_THRESHOLD } from "@/lib/constants";
import type { TriageSuggestions } from "@/lib/queries";
import type { CaseStatus } from "@/lib/case-status";
import { AlertTriangle, Sparkles, PlayCircle, Check } from "lucide-react";

export function TriagePanel({
  caseId,
  status,
  suggestions,
}: {
  caseId: string;
  status: CaseStatus;
  suggestions: TriageSuggestions | null;
}) {
  const [pending, start] = useTransition();
  const low = suggestions !== null && suggestions.confidence < LOW_CONFIDENCE_THRESHOLD;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {status === "registered" && (
          <Button size="sm" onClick={() => start(() => beginReview(caseId))} disabled={pending}>
            <PlayCircle /> Begin review
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => start(() => runTriage(caseId))}
          disabled={pending}
        >
          <Sparkles /> {suggestions ? "Re-run AI triage" : "Run AI triage"}
        </Button>
      </div>

      {suggestions && (
        <div className="rounded-md border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              AI suggestion
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                low ? "bg-warning/15 text-warning" : "bg-accent/15 text-accent"
              }`}
            >
              {Math.round(suggestions.confidence * 100)}% · {suggestions.modelVersion}
            </span>
          </div>

          {low && (
            <div className="mb-3 flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-2 text-xs">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
              Low confidence — verify before acting.
            </div>
          )}

          <p className="text-sm leading-relaxed">{suggestions.summary}</p>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Category</dt>
              <dd>{suggestions.category || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Department</dt>
              <dd>{suggestions.suggestedDepartment || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Urgency</dt>
              <dd className="capitalize">{suggestions.urgency || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Flags</dt>
              <dd>
                {suggestions.isNonGrievance ? "Non-grievance " : ""}
                {suggestions.isAbusive ? "Abusive" : ""}
                {!suggestions.isNonGrievance && !suggestions.isAbusive ? "None" : ""}
              </dd>
            </div>
          </dl>

          {suggestions.missingInfo.length > 0 && (
            <div className="mt-3">
              <div className="text-xs text-muted-foreground">Missing information</div>
              <ul className="mt-1 list-inside list-disc text-sm">
                {suggestions.missingInfo.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          <Button
            size="sm"
            variant="outline"
            className="mt-4"
            disabled={pending}
            onClick={() =>
              start(() =>
                applyTriageSuggestions({
                  caseId,
                  category: suggestions.category,
                  subcategory: suggestions.subcategory,
                  priority: (["low", "normal", "high", "urgent"].includes(suggestions.urgency)
                    ? suggestions.urgency
                    : "normal") as "low" | "normal" | "high" | "urgent",
                  urgencyFlag: suggestions.urgency === "urgent" || suggestions.isAbusive,
                })
              )
            }
          >
            <Check /> Apply to case
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            You are accepting these as a human decision. Routing still requires officer approval.
          </p>
        </div>
      )}
    </div>
  );
}
