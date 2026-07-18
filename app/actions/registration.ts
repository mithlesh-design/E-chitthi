"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { grievanceCases, caseStatusHistory } from "@/db/schema";
import { requirePermission } from "@/lib/guard";
import { PERMISSIONS } from "@/lib/rbac";
import { recordAudit } from "@/lib/audit";
import { canTransition } from "@/lib/case-status";

const registrationSchema = z.object({
  caseId: z.string().uuid(),
  title: z.string().trim().optional(),
  complaintText: z.string().trim().optional(),
  language: z.string().trim().optional(),
  category: z.string().trim().optional(),
  subcategory: z.string().trim().optional(),
  district: z.string().trim().optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  urgencyFlag: z.union([z.literal("on"), z.null()]).optional(),
});

export type RegistrationState = { error: string | null };

/* Human confirms/corrects AI-extracted metadata, then registers the case:
   received -> registered. Every edit is captured as an audited transition. */
export async function confirmRegistration(
  _prev: RegistrationState,
  formData: FormData
): Promise<RegistrationState> {
  const actor = await requirePermission(PERMISSIONS.EXTRACTION_VERIFY);

  const parsed = registrationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Please check the form — a field is invalid." };
  const d = parsed.data;

  const [existing] = await db
    .select({ status: grievanceCases.currentStatus })
    .from(grievanceCases)
    .where(eq(grievanceCases.id, d.caseId))
    .limit(1);

  if (!existing) return { error: "Case not found." };
  if (!canTransition(existing.status, "registered")) {
    return { error: `Cannot register a case in status "${existing.status}".` };
  }

  await db
    .update(grievanceCases)
    .set({
      title: d.title,
      complaintText: d.complaintText,
      language: d.language,
      category: d.category,
      subcategory: d.subcategory,
      district: d.district,
      priority: d.priority,
      urgencyFlag: d.urgencyFlag === "on",
      currentStatus: "registered",
      currentOwnerId: actor.id,
      updatedAt: new Date(),
    })
    .where(eq(grievanceCases.id, d.caseId));

  await db.insert(caseStatusHistory).values({
    caseId: d.caseId,
    fromStatus: existing.status,
    toStatus: "registered",
    actorType: "human",
    changedBy: actor.id,
    note: "Registered after metadata verification",
  });

  await recordAudit({
    entityType: "grievance_case",
    entityId: d.caseId,
    caseId: d.caseId,
    action: "case.register",
    actorType: "human",
    actorUserId: actor.id,
    after: { category: d.category, priority: d.priority },
  });

  revalidatePath("/office/registration");
  revalidatePath("/office");
  redirect("/office/registration");
}
