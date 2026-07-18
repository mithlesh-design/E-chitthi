import { db, type Executor } from "@/db/client";
import { auditEvents } from "@/db/schema";
import { auth } from "@/auth";

/* Every mutation in the system must record an audit event. Audit rows are
   append-only — never UPDATE or DELETE them. actor_type separates machine
   (AI) actions from human decisions, per the explainability requirement. */

type ActorType = "machine" | "human" | "system";

export type AuditInput = {
  entityType: string;
  entityId?: string | null;
  action: string;
  caseId?: string | null;
  actorType?: ActorType;
  actorUserId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ip?: string | null;
};

export async function recordAudit(input: AuditInput, exec: Executor = db): Promise<void> {
  let actorUserId = input.actorUserId ?? null;
  const actorType: ActorType = input.actorType ?? "human";

  if (actorType === "human" && !actorUserId) {
    const session = await auth();
    actorUserId = session?.user?.id ?? null;
  }

  await exec.insert(auditEvents).values({
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    action: input.action,
    caseId: input.caseId ?? null,
    actorType,
    actorUserId,
    before: input.before ?? null,
    after: input.after ?? null,
    ip: input.ip ?? null,
  });
}

/* Wrap a mutation so it always emits an audit event on success. */
export async function withAudit<T>(
  audit: Omit<AuditInput, "after"> & { after?: (result: T) => Record<string, unknown> | null },
  mutation: () => Promise<T>
): Promise<T> {
  const result = await mutation();
  await recordAudit({
    ...audit,
    after: audit.after ? audit.after(result) : null,
  });
  return result;
}
