"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { grievanceCases, citizens } from "@/db/schema";
import { requirePermission } from "@/lib/guard";
import { PERMISSIONS } from "@/lib/rbac";
import {
  createDraft,
  submitForApproval,
  approveDraft,
  signDraft,
  rejectDraft,
  dispatchDraft,
} from "@/lib/correspondence";
import { getTemplate, renderTemplate } from "@/lib/templates";
import { getLatestTriage } from "@/lib/queries";
import { generateDraftBody } from "@/lib/ai/draft";
import { policyFor } from "@/lib/policy";

/* AI-assisted draft generation (returns text; nothing persisted until saved). */
export async function draftWithAI(input: {
  caseId: string;
  templateKey: string;
  departmentName?: string;
}): Promise<{ subject: string; body: string }> {
  await requirePermission(PERMISSIONS.DRAFT_CREATE);
  const template = getTemplate(input.templateKey);
  if (!template) throw new Error("Unknown template");

  const [gc] = await db
    .select({
      ref: grievanceCases.referenceNumber,
      subject: grievanceCases.title,
      district: grievanceCases.district,
      intake: grievanceCases.intakeDatetime,
      citizenId: grievanceCases.citizenId,
      category: grievanceCases.category,
    })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, input.caseId))
    .limit(1);
  if (!gc) throw new Error("Case not found");

  let complainant = "the complainant";
  if (gc.citizenId) {
    const [cz] = await db.select({ name: citizens.name }).from(citizens).where(eq(citizens.id, gc.citizenId)).limit(1);
    if (cz?.name) complainant = cz.name;
  }
  const triage = await getLatestTriage(input.caseId);

  const vars: Record<string, string> = {
    reference: gc.ref,
    subject: gc.subject ?? "Grievance",
    department: input.departmentName ?? "the concerned department",
    district: gc.district ?? "—",
    intakeDate: new Date(gc.intake).toLocaleDateString(),
    complainant,
    summary: triage?.summary ?? gc.subject ?? "See attached complaint.",
    missingInfo: triage?.missingInfo?.join("; ") ?? "—",
    outcome: "As per the action taken report.",
    forwardedDate: new Date().toLocaleDateString(),
  };

  const subject = renderTemplate(template.subject, vars);
  const policy = policyFor(gc.category, gc.subject);
  const { body } = await generateDraftBody({ template, vars, policy });
  return { subject, body };
}

const createSchema = z.object({
  caseId: z.string().uuid(),
  type: z.enum([
    "forwarding_letter",
    "clarification_request",
    "closure_communication",
    "reminder_notice",
    "common_covering_letter",
    "internal_note",
    "escalation_memo",
  ]),
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
  targetDepartmentId: z.string().uuid().optional().or(z.literal("")),
});

export type DraftState = { error: string | null };

export async function saveDraft(_prev: DraftState, formData: FormData): Promise<DraftState> {
  const actor = await requirePermission(PERMISSIONS.DRAFT_CREATE);
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Please complete the subject and body." };
  const d = parsed.data;

  const comm = await createDraft({
    caseId: d.caseId,
    type: d.type,
    subject: d.subject,
    body: d.body,
    targetDepartmentId: d.targetDepartmentId || null,
    createdBy: actor.id,
  });

  revalidatePath("/office/correspondence");
  redirect(`/office/correspondence/${comm.id}`);
}

export async function submitDraftAction(id: string) {
  const actor = await requirePermission(PERMISSIONS.DRAFT_CREATE);
  await submitForApproval(id, actor.id);
  revalidatePath(`/office/correspondence/${id}`);
}

export async function approveDraftAction(id: string) {
  const actor = await requirePermission(PERMISSIONS.DRAFT_APPROVE);
  await approveDraft(id, actor.id);
  revalidatePath(`/office/correspondence/${id}`);
}

export async function signDraftAction(id: string) {
  const actor = await requirePermission(PERMISSIONS.DISPATCH_SIGN);
  await signDraft(id, actor.id);
  revalidatePath(`/office/correspondence/${id}`);
}

export async function rejectDraftAction(id: string) {
  const actor = await requirePermission(PERMISSIONS.DRAFT_APPROVE);
  await rejectDraft(id, actor.id);
  revalidatePath(`/office/correspondence/${id}`);
}

export async function dispatchDraftAction(
  id: string,
  channel: "official_email" | "dept_portal" | "api" | "eoffice" | "hard_copy"
) {
  const actor = await requirePermission(PERMISSIONS.DISPATCH_SIGN);
  await dispatchDraft(id, actor.id, channel);
  revalidatePath(`/office/correspondence/${id}`);
  revalidatePath("/office/dispatch");
}
