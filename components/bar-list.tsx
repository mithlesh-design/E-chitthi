import { cn } from "@/lib/utils";
import { STATUS_LABEL, type CaseStatus } from "@/lib/case-status";

/* Accessible magnitude chart: horizontal bars, single hue, every value
   directly labeled (identity never color-alone). Optional status mode colors
   each bar by its case status — legitimate status use, always with text. */

type Datum = { label: string; value: number };

const STATUS_VAR: Record<string, string> = {
  received: "var(--status-received)",
  registered: "var(--status-registered)",
  under_review: "var(--status-under_review)",
  forwarded: "var(--status-forwarded)",
  awaiting_dept_response: "var(--status-awaiting)",
  action_received: "var(--status-action_received)",
  closed: "var(--status-closed)",
  reopened: "var(--status-reopened)",
};

export function BarList({
  data,
  status = false,
  className,
}: {
  data: Datum[];
  status?: boolean;
  className?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No data yet.</p>;
  }

  return (
    <ul className={cn("flex flex-col gap-2.5", className)}>
      {data.map((d) => {
        const label = status ? STATUS_LABEL[d.label as CaseStatus] ?? d.label : d.label;
        const color = status ? STATUS_VAR[d.label] ?? "var(--color-primary)" : "var(--color-primary)";
        return (
          <li key={d.label} className="flex items-center gap-3 text-sm">
            <span className="w-40 shrink-0 truncate capitalize" title={label}>
              {label}
            </span>
            <div className="flex h-5 flex-1 items-center">
              <div
                className="h-2.5 rounded"
                style={{ width: `${(d.value / max) * 100}%`, minWidth: 4, backgroundColor: color }}
                aria-hidden
              />
            </div>
            <span className="w-10 shrink-0 text-right tabular-nums font-medium">{d.value}</span>
          </li>
        );
      })}
    </ul>
  );
}
