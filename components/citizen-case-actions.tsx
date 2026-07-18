"use client";

import { useActionState } from "react";
import {
  submitClarification,
  requestReopen,
  type CitizenActionState,
} from "@/app/actions/citizen";
import { Button } from "@/components/ui/button";
import { Textarea, Field } from "@/components/ui/input";

const initial: CitizenActionState = { error: null, ok: false };

export function CitizenCaseActions({ refNumber, closed }: { refNumber: string; closed: boolean }) {
  const [clarState, clarAction, clarPending] = useActionState(submitClarification, initial);
  const [reopenState, reopenAction, reopenPending] = useActionState(requestReopen, initial);

  return (
    <div className="flex flex-col gap-6">
      <form action={clarAction} className="flex flex-col gap-3">
        <input type="hidden" name="ref" value={refNumber} />
        <Field label="Add clarification" htmlFor="message" hint="Provide any additional information for your grievance.">
          <Textarea id="message" name="message" placeholder="Your message to the grievance cell…" />
        </Field>
        {clarState.ok && <p className="text-sm text-success">Clarification submitted.</p>}
        {clarState.error && <p role="alert" className="text-sm text-destructive">{clarState.error}</p>}
        <div>
          <Button type="submit" size="sm" variant="outline" disabled={clarPending}>
            {clarPending ? "Submitting…" : "Submit clarification"}
          </Button>
        </div>
      </form>

      {closed && (
        <form action={reopenAction} className="flex flex-col gap-3 border-t border-border pt-4">
          <input type="hidden" name="ref" value={refNumber} />
          <Field label="Request reopening" htmlFor="reason" hint="If you are not satisfied, you may request that this grievance be reopened.">
            <Textarea id="reason" name="reason" placeholder="Reason for reopening…" />
          </Field>
          {reopenState.ok && <p className="text-sm text-success">Reopen request submitted for review.</p>}
          {reopenState.error && <p role="alert" className="text-sm text-destructive">{reopenState.error}</p>}
          <div>
            <Button type="submit" size="sm" variant="outline" disabled={reopenPending}>
              {reopenPending ? "Submitting…" : "Request reopening"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
