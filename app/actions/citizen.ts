"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { grievanceCases, caseActions } from "@/db/schema";
import { createIntakeCase } from "@/lib/case-service";
import { recordAudit } from "@/lib/audit";

const submitSchema = z.object({
  senderName: z.string().trim().min(1, "Name is required"),
  mobile: z.string().trim().min(6, "A valid mobile number is required"),
  email: z.string().trim().optional(),
  district: z.string().trim().optional(),
  title: z.string().trim().min(1, "Subject is required"),
  complaintText: z.string().trim().min(1, "Complaint details are required"),
});

export type SubmitState = { error: string | null };

export async function submitGrievance(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  const parsed = submitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const d = parsed.data;

  const created = await createIntakeCase({
    sourceChannel: "web_portal",
    title: d.title,
    complaintText: d.complaintText,
    district: d.district,
    citizen: {
      name: d.senderName,
      mobile: d.mobile,
      email: d.email,
      district: d.district,
    },
  });

  redirect(`/submit/success?ref=${encodeURIComponent(created.referenceNumber)}`);
}

async function caseByRef(ref: string) {
  const [c] = await db
    .select({ id: grievanceCases.id, status: grievanceCases.currentStatus })
    .from(grievanceCases)
    .where(eq(grievanceCases.referenceNumber, ref))
    .limit(1);
  return c ?? null;
}

export type CitizenActionState = { error: string | null; ok: boolean };

export async function submitClarification(
  _prev: CitizenActionState,
  formData: FormData
): Promise<CitizenActionState> {
  const ref = String(formData.get("ref") ?? "");
  const message = String(formData.get("message") ?? "").trim();
  if (!message) return { error: "Please enter your clarification.", ok: false };

  const c = await caseByRef(ref);
  if (!c) return { error: "Grievance not found.", ok: false };

  await db.insert(caseActions).values({
    caseId: c.id,
    actionType: "citizen_clarification",
    note: message,
    actorType: "human",
  });
  await recordAudit({
    entityType: "grievance_case",
    entityId: c.id,
    caseId: c.id,
    action: "citizen.clarification",
    actorType: "human",
  });
  revalidatePath(`/track`);
  return { error: null, ok: true };
}

export async function requestReopen(
  _prev: CitizenActionState,
  formData: FormData
): Promise<CitizenActionState> {
  const ref = String(formData.get("ref") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) return { error: "Please give a reason for reopening.", ok: false };

  const c = await caseByRef(ref);
  if (!c) return { error: "Grievance not found.", ok: false };
  if (c.status !== "closed") return { error: "Only closed grievances can be reopened.", ok: false };

  await db.insert(caseActions).values({
    caseId: c.id,
    actionType: "reopen_request",
    note: reason,
    actorType: "human",
  });
  await recordAudit({
    entityType: "grievance_case",
    entityId: c.id,
    caseId: c.id,
    action: "citizen.reopen_request",
    actorType: "human",
  });
  revalidatePath(`/track`);
  return { error: null, ok: true };
}
