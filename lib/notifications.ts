import { db } from "@/db/client";
import { notifications } from "@/db/schema";
import { recordAudit } from "@/lib/audit";

/* Records a citizen/user notification. Actual SMS/email delivery is a Phase-2
   gateway integration; here we persist the record (status 'queued') so the
   milestone communication and audit trail exist. */

type Channel = "email" | "sms" | "in_app";

export async function notifyCitizen(params: {
  caseId: string;
  citizenId?: string | null;
  channel?: Channel;
  subject: string;
  body: string;
}) {
  const [row] = await db
    .insert(notifications)
    .values({
      caseId: params.caseId,
      recipientCitizenId: params.citizenId ?? null,
      channel: params.channel ?? "sms",
      subject: params.subject,
      body: params.body,
      status: "queued",
    })
    .returning({ id: notifications.id });

  await recordAudit({
    entityType: "notification",
    entityId: row.id,
    caseId: params.caseId,
    action: "notification.queue",
    actorType: "system",
    after: { subject: params.subject },
  });

  return row;
}
