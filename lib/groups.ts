import { and, desc, eq, inArray, count } from "drizzle-orm";
import { db } from "@/db/client";
import {
  caseGroups,
  grievanceCases,
  caseCommunications,
  caseStatusHistory,
  caseAssignments,
} from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { notifyCitizen } from "@/lib/notifications";
import { startSlaTimer } from "@/lib/sla";
import { canTransition } from "@/lib/case-status";

export async function createGroup(params: {
  title: string;
  theme?: string;
  category?: string;
  caseIds: string[];
  createdBy: string;
}) {
  const [group] = await db
    .insert(caseGroups)
    .values({
      title: params.title,
      theme: params.theme,
      category: params.category,
      createdBy: params.createdBy,
    })
    .returning();

  await db
    .update(grievanceCases)
    .set({ groupId: group.id, updatedAt: new Date() })
    .where(inArray(grievanceCases.id, params.caseIds));

  await recordAudit({
    entityType: "case_group",
    entityId: group.id,
    action: "group.create",
    actorUserId: params.createdBy,
    after: { title: params.title, size: params.caseIds.length },
  });
  return group;
}

export async function getGroups() {
  return db
    .select({
      id: caseGroups.id,
      title: caseGroups.title,
      category: caseGroups.category,
      createdAt: caseGroups.createdAt,
      size: count(grievanceCases.id),
    })
    .from(caseGroups)
    .leftJoin(grievanceCases, eq(grievanceCases.groupId, caseGroups.id))
    .groupBy(caseGroups.id)
    .orderBy(desc(caseGroups.createdAt));
}

export async function getGroupDetail(id: string) {
  const [group] = await db.select().from(caseGroups).where(eq(caseGroups.id, id)).limit(1);
  if (!group) return null;
  const members = await db
    .select()
    .from(grievanceCases)
    .where(eq(grievanceCases.groupId, id))
    .orderBy(desc(grievanceCases.createdAt));
  return { group, members };
}

/* Smart batch forwarding: one signed common covering letter dispatched to a
   department for every routable case in the group. Each case is forwarded,
   assigned, SLA-timed, and its citizen notified — individual records stay
   linked to the group action. Signature gate (DISPATCH_SIGN) still applies. */
export async function batchForward(params: {
  groupId: string;
  targetDepartmentId: string;
  subject: string;
  body: string;
  channel: "official_email" | "dept_portal" | "api" | "eoffice" | "hard_copy";
  actorId: string;
}) {
  return db.transaction(async (tx) => {
    const members = await tx
      .select({
        id: grievanceCases.id,
        status: grievanceCases.currentStatus,
        citizenId: grievanceCases.citizenId,
        ref: grievanceCases.referenceNumber,
        priority: grievanceCases.priority,
      })
      .from(grievanceCases)
      .where(
        and(
          eq(grievanceCases.groupId, params.groupId),
          inArray(grievanceCases.currentStatus, ["registered", "under_review"])
        )
      );

    let firstCommId: string | null = null;
    let forwarded = 0;
    const now = new Date();

    for (const m of members) {
      if (!canTransition(m.status, "forwarded")) continue;

      const [comm] = await tx
        .insert(caseCommunications)
        .values({
          caseId: m.id,
          type: "common_covering_letter",
          direction: "outbound",
          channel: params.channel,
          targetDepartmentId: params.targetDepartmentId,
          subject: params.subject,
          body: params.body,
          approvalState: "dispatched",
          createdBy: params.actorId,
          signedBy: params.actorId,
          dispatchedAt: now,
        })
        .returning({ id: caseCommunications.id });
      firstCommId ??= comm.id;
      forwarded += 1;

      await tx
        .update(grievanceCases)
        .set({ currentStatus: "forwarded", currentDepartmentId: params.targetDepartmentId, updatedAt: now })
        .where(eq(grievanceCases.id, m.id));
      await tx.insert(caseStatusHistory).values({
        caseId: m.id,
        fromStatus: m.status,
        toStatus: "forwarded",
        actorType: "human",
        changedBy: params.actorId,
        note: "Batch-forwarded via common covering letter",
      });
      await tx.insert(caseAssignments).values({
        caseId: m.id,
        assigneeDepartmentId: params.targetDepartmentId,
        roleContext: "receiving_department",
        isPrimary: true,
        assignedBy: params.actorId,
      });
      await startSlaTimer(m.id, params.targetDepartmentId, m.priority, tx);
      await notifyCitizen(
        {
          caseId: m.id,
          citizenId: m.citizenId,
          subject: `Update on grievance ${m.ref}`,
          body: "Your grievance has been forwarded to the concerned department as part of a grouped action.",
        },
        tx
      );
    }

    if (firstCommId) {
      await tx.update(caseGroups).set({ commonLetterId: firstCommId }).where(eq(caseGroups.id, params.groupId));
    }

    await recordAudit(
      {
        entityType: "case_group",
        entityId: params.groupId,
        action: "group.batch_forward",
        actorUserId: params.actorId,
        after: { department: params.targetDepartmentId, forwarded },
      },
      tx
    );

    return { forwarded };
  });
}
