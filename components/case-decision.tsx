"use client";

import { useActionState, useTransition } from "react";
import { closeCase, reopenCase, type LifecycleState } from "@/app/actions/lifecycle";
import { Button } from "@/components/ui/button";
import { Textarea, Select, Field } from "@/components/ui/input";
import { CheckCircle2, RotateCcw } from "lucide-react";
import type { CaseStatus } from "@/lib/case-status";

const initial: LifecycleState = { error: null };

export function CaseDecision({
  caseId,
  status,
  canClose,
  canReopen,
}: {
  caseId: string;
  status: CaseStatus;
  canClose: boolean;
  canReopen: boolean;
}) {
  const [state, formAction, closing] = useActionState(closeCase, initial);
  const [pending, start] = useTransition();

  const closable = canClose && (status === "under_review" || status === "action_received");

  if (status === "closed") {
    return canReopen ? (
      <Button size="sm" variant="outline" disabled={pending} onClick={() => start(() => reopenCase(caseId))}>
        <RotateCcw /> Reopen case
      </Button>
    ) : (
      <p className="text-sm text-muted-foreground">Case closed.</p>
    );
  }

  if (!closable) {
    return <p className="text-sm text-muted-foreground">No closure available at this stage.</p>;
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="caseId" value={caseId} />
      <Field label="Closure reason" htmlFor="reason" required>
        <Select id="reason" name="reason" defaultValue="final_action_accepted">
          <option value="final_action_accepted">Final action accepted</option>
          <option value="office_disposal">Office disposal</option>
          <option value="duplicate_merged">Duplicate / merged</option>
          <option value="out_of_jurisdiction">Out of jurisdiction</option>
          <option value="incomplete_expired">Incomplete (clarification expired)</option>
        </Select>
      </Field>
      <Field label="Closure note" htmlFor="note" required>
        <Textarea id="note" name="note" required className="min-h-16" placeholder="Reason for closure…" />
      </Field>
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <div>
        <Button type="submit" size="sm" disabled={closing}>
          <CheckCircle2 /> {closing ? "Closing…" : "Close case"}
        </Button>
      </div>
    </form>
  );
}
