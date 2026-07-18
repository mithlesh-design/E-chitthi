"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/guard";
import { PERMISSIONS } from "@/lib/rbac";
import { createGroup, batchForward, getGroupDetail } from "@/lib/groups";
import { getTemplate, renderTemplate } from "@/lib/templates";
import { generateDraftBody } from "@/lib/ai/draft";

const createSchema = z.object({
  title: z.string().trim().min(1),
  category: z.string().trim().optional(),
  theme: z.string().trim().optional(),
});

export type GroupState = { error: string | null };

export async function createGroupAction(_prev: GroupState, formData: FormData): Promise<GroupState> {
  const actor = await requirePermission(PERMISSIONS.CASE_TRIAGE);
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  const caseIds = formData.getAll("caseIds").map(String).filter(Boolean);
  if (!parsed.success || caseIds.length < 2) {
    return { error: "A group needs a title and at least two cases." };
  }

  const group = await createGroup({
    title: parsed.data.title,
    theme: parsed.data.theme,
    category: parsed.data.category,
    caseIds,
    createdBy: actor.id,
  });

  revalidatePath("/office/clusters");
  redirect(`/office/groups/${group.id}`);
}

export async function draftCoveringLetter(groupId: string, departmentName?: string) {
  await requirePermission(PERMISSIONS.DRAFT_CREATE);
  const detail = await getGroupDetail(groupId);
  if (!detail) throw new Error("Group not found");
  const template = getTemplate("covering_v1")!;

  const vars = {
    department: departmentName ?? "the concerned department",
    count: String(detail.members.length),
    category: detail.group.category ?? "the reported issue",
  };
  const subject = renderTemplate(template.subject, vars);
  const { body } = await generateDraftBody({ template, vars });
  return { subject, body };
}

const forwardSchema = z.object({
  groupId: z.string().uuid(),
  targetDepartmentId: z.string().uuid(),
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
  channel: z.enum(["official_email", "dept_portal", "api", "eoffice", "hard_copy"]),
});

export async function batchForwardAction(_prev: GroupState, formData: FormData): Promise<GroupState> {
  const actor = await requirePermission(PERMISSIONS.DISPATCH_SIGN);
  const parsed = forwardSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Select a department and provide the covering letter." };

  await batchForward({ ...parsed.data, actorId: actor.id });
  revalidatePath(`/office/groups/${parsed.data.groupId}`);
  return { error: null };
}
