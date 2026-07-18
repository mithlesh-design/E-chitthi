"use client";

import { useState, useTransition } from "react";
import {
  submitDraftAction,
  approveDraftAction,
  signDraftAction,
  rejectDraftAction,
  dispatchDraftAction,
} from "@/app/actions/correspondence";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Check, PenLine, Send, Undo2, X } from "lucide-react";

type State = "draft" | "pending_approval" | "approved" | "signed" | "dispatched" | "rejected";

export function ApprovalActions({
  id,
  state,
  perms,
}: {
  id: string;
  state: State;
  perms: { create: boolean; approve: boolean; sign: boolean };
}) {
  const [pending, start] = useTransition();
  const [channel, setChannel] = useState<
    "official_email" | "dept_portal" | "api" | "eoffice" | "hard_copy"
  >("official_email");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {state === "draft" && perms.create && (
        <Button size="sm" disabled={pending} onClick={() => start(() => submitDraftAction(id))}>
          <PenLine /> Submit for approval
        </Button>
      )}

      {state === "pending_approval" && perms.approve && (
        <>
          <Button size="sm" disabled={pending} onClick={() => start(() => approveDraftAction(id))}>
            <Check /> Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => start(() => rejectDraftAction(id))}
          >
            <X /> Reject
          </Button>
        </>
      )}

      {state === "approved" && perms.sign && (
        <Button size="sm" disabled={pending} onClick={() => start(() => signDraftAction(id))}>
          <PenLine /> Apply digital signature
        </Button>
      )}

      {state === "signed" && perms.sign && (
        <div className="flex items-center gap-2">
          <Select
            value={channel}
            onChange={(e) => setChannel(e.target.value as typeof channel)}
            className="h-9 w-auto"
          >
            <option value="official_email">Official email</option>
            <option value="dept_portal">Department portal</option>
            <option value="api">API</option>
            <option value="eoffice">e-office</option>
            <option value="hard_copy">Hard copy</option>
          </Select>
          <Button size="sm" disabled={pending} onClick={() => start(() => dispatchDraftAction(id, channel))}>
            <Send /> Dispatch
          </Button>
        </div>
      )}

      {state === "rejected" && (
        <span className="inline-flex items-center gap-1 text-sm text-destructive">
          <Undo2 className="size-4" /> Rejected — create a new draft.
        </span>
      )}

      {state === "dispatched" && (
        <span className="inline-flex items-center gap-1 text-sm text-success">
          <Check className="size-4" /> Dispatched.
        </span>
      )}
    </div>
  );
}
