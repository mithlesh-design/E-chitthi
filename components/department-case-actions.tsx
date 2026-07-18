"use client";

import { useActionState, useState, useTransition } from "react";
import { acceptCase, rejectBack, postResponse, type ResponseState } from "@/app/actions/department";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Field } from "@/components/ui/input";
import { Check, RotateCcw } from "lucide-react";
import type { CaseStatus } from "@/lib/case-status";

const initial: ResponseState = { error: null };

export function DepartmentCaseActions({
  caseId,
  status,
}: {
  caseId: string;
  status: CaseStatus;
}) {
  const [pending, start] = useTransition();
  const [state, formAction, submitting] = useActionState(postResponse, initial);
  const [reason, setReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const accepted = status === "awaiting_dept_response" || status === "action_received";

  return (
    <div className="flex flex-col gap-5">
      {status === "forwarded" && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={pending} onClick={() => start(() => acceptCase(caseId))}>
            <Check /> Accept case
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowReject((v) => !v)}>
            <RotateCcw /> Return to office
          </Button>
        </div>
      )}

      {showReject && status === "forwarded" && (
        <div className="flex flex-col gap-2 rounded-md border border-border p-3">
          <Field label="Reason for returning" htmlFor="rejectReason" required>
            <Input
              id="rejectReason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Not under this department's jurisdiction"
            />
          </Field>
          <div>
            <Button
              size="sm"
              variant="destructive"
              disabled={pending || reason.trim().length === 0}
              onClick={() => start(() => rejectBack(caseId, reason))}
            >
              Confirm return
            </Button>
          </div>
        </div>
      )}

      {accepted && (
        <form action={formAction} className="flex flex-col gap-4 border-t border-border pt-4">
          <input type="hidden" name="caseId" value={caseId} />
          <h3 className="text-sm font-semibold">Report action taken</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Response type" htmlFor="responseType" required>
              <Select id="responseType" name="responseType" defaultValue="interim">
                <option value="interim">Interim update</option>
                <option value="final">Final action taken</option>
              </Select>
            </Field>
            <Field label="Response document" htmlFor="responseDoc" hint="Optional attachment (PDF/image).">
              <Input id="responseDoc" name="responseDoc" type="file" accept="application/pdf,image/*" className="pt-2" />
            </Field>
          </div>
          <Field label="Action note" htmlFor="actionTaken" required hint="A task cannot be reported without an action note.">
            <Textarea id="actionTaken" name="actionTaken" required placeholder="Describe the action taken…" />
          </Field>
          {state?.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
          <div>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Submitting…" : "Submit response"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
