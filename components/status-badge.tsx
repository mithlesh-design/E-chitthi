import { cn } from "@/lib/utils";
import { STATUS_LABEL, type CaseStatus } from "@/lib/case-status";

/* Status carries meaning by both color AND text (WCAG color-not-only). The dot
   uses the per-status CSS var; the label always reads the status in words. */

const DOT_VAR: Record<CaseStatus, string> = {
  received: "var(--status-received)",
  registered: "var(--status-registered)",
  under_review: "var(--status-under_review)",
  forwarded: "var(--status-forwarded)",
  awaiting_dept_response: "var(--status-awaiting)",
  action_received: "var(--status-action_received)",
  closed: "var(--status-closed)",
  reopened: "var(--status-reopened)",
};

export function StatusBadge({
  status,
  className,
}: {
  status: CaseStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground",
        className
      )}
    >
      <span
        className="size-1.5 rounded-full"
        style={{ backgroundColor: DOT_VAR[status] }}
        aria-hidden
      />
      {STATUS_LABEL[status]}
    </span>
  );
}
