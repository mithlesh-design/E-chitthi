import { PERMISSIONS, type Permission } from "./rbac";

/* The case lifecycle. A case NEVER auto-closes on forwarding; closure is a
   policy-gated, permissioned transition. Every transition here records to
   case_status_history with actor_type separating machine from human. */

export type CaseStatus =
  | "received"
  | "registered"
  | "under_review"
  | "forwarded"
  | "awaiting_dept_response"
  | "action_received"
  | "closed"
  | "reopened";

type Transition = {
  to: CaseStatus;
  requires?: Permission; // human permission gate, if any
  label: string;
};

export const TRANSITIONS: Record<CaseStatus, Transition[]> = {
  received: [{ to: "registered", requires: PERMISSIONS.EXTRACTION_VERIFY, label: "Register" }],
  registered: [{ to: "under_review", requires: PERMISSIONS.CASE_TRIAGE, label: "Begin review" }],
  under_review: [
    { to: "forwarded", requires: PERMISSIONS.ROUTE_APPROVE, label: "Approve routing & forward" },
    { to: "closed", requires: PERMISSIONS.CASE_CLOSE, label: "Close (disposal / out of scope)" },
  ],
  forwarded: [
    { to: "awaiting_dept_response", requires: PERMISSIONS.DEPT_ACCEPT, label: "Department accepted" },
  ],
  awaiting_dept_response: [
    { to: "action_received", requires: PERMISSIONS.DEPT_RESPOND, label: "Action taken received" },
  ],
  action_received: [
    { to: "closed", requires: PERMISSIONS.CASE_CLOSE, label: "Accept action & close" },
    { to: "forwarded", requires: PERMISSIONS.ROUTE_APPROVE, label: "Return / re-forward" },
  ],
  closed: [{ to: "reopened", requires: PERMISSIONS.CASE_TRIAGE, label: "Reopen" }],
  reopened: [
    { to: "under_review", requires: PERMISSIONS.CASE_TRIAGE, label: "Resume review" },
  ],
};

export function allowedTransitions(from: CaseStatus): Transition[] {
  return TRANSITIONS[from] ?? [];
}

export function canTransition(from: CaseStatus, to: CaseStatus): boolean {
  return allowedTransitions(from).some((t) => t.to === to);
}

/* citizen-facing, public-safe milestone label (never exposes internal notes) */
export const CITIZEN_MILESTONE: Record<CaseStatus, string> = {
  received: "Received",
  registered: "Registered",
  under_review: "Under review",
  forwarded: "Forwarded to department",
  awaiting_dept_response: "Awaiting department response",
  action_received: "Action received",
  closed: "Closed",
  reopened: "Reopened",
};

export const STATUS_LABEL: Record<CaseStatus, string> = {
  received: "Received",
  registered: "Registered",
  under_review: "Under review",
  forwarded: "Forwarded",
  awaiting_dept_response: "Awaiting dept.",
  action_received: "Action received",
  closed: "Closed",
  reopened: "Reopened",
};
