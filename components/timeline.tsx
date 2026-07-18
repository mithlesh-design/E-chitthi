import { cn } from "@/lib/utils";
import type { TimelineEvent } from "@/lib/queries";
import { CircleDot, FileText, Mail, Send } from "lucide-react";

const ICONS = {
  status: CircleDot,
  action: FileText,
  communication: Mail,
  response: Send,
} as const;

export function Timeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No activity yet.</p>;
  }

  return (
    <ol className="relative flex flex-col gap-5 pl-2">
      {events.map((e, i) => {
        const Icon = ICONS[e.kind];
        return (
          <li key={i} className="relative flex gap-3">
            <div className="flex flex-col items-center">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-card">
                <Icon className="size-3.5 text-primary" />
              </span>
              {i < events.length - 1 && <span className="mt-1 w-px flex-1 bg-border" />}
            </div>
            <div className="pb-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium capitalize">{e.label}</span>
                {e.actorType && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-medium uppercase",
                      e.actorType === "machine"
                        ? "bg-accent/15 text-accent"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {e.actorType === "machine" ? "AI" : e.actorType}
                  </span>
                )}
              </div>
              {e.detail && <p className="mt-0.5 text-sm text-muted-foreground">{e.detail}</p>}
              <time className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                {new Date(e.at).toLocaleString()}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
