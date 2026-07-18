"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/guard";
import { PERMISSIONS } from "@/lib/rbac";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases } from "@/db/schema";
import { createIntakeCase } from "@/lib/case-service";
import { uploadCaseDocument } from "@/lib/documents";
import { processDocumentOcr } from "@/lib/ocr";
import { transcribeAndStore } from "@/lib/ai/transcribe";

const intakeSchema = z.object({
  sourceChannel: z.enum([
    "physical_letter",
    "email",
    "web_portal",
    "mobile_app",
    "assisted_entry",
    "api_eoffice",
  ]),
  receivedOffice: z.string().trim().optional(),
  title: z.string().trim().optional(),
  complaintText: z.string().trim().optional(),
  language: z.string().trim().optional(),
  district: z.string().trim().optional(),
  senderName: z.string().trim().optional(),
  mobile: z.string().trim().optional(),
  email: z.string().trim().optional(),
  postalAddress: z.string().trim().optional(),
});

export type IntakeState = { error: string | null };

export async function createIntake(_prev: IntakeState, formData: FormData): Promise<IntakeState> {
  const actor = await requirePermission(PERMISSIONS.INTAKE_CREATE);

  const parsed = intakeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "Please check the form — a required field is invalid." };
  }
  const d = parsed.data;

  const created = await createIntakeCase(
    {
      sourceChannel: d.sourceChannel,
      receivedOffice: d.receivedOffice,
      title: d.title,
      complaintText: d.complaintText,
      language: d.language,
      district: d.district,
      citizen: {
        name: d.senderName,
        mobile: d.mobile,
        email: d.email,
        postalAddress: d.postalAddress,
        district: d.district,
      },
    },
    actor.id
  );

  const file = formData.get("scan");
  if (file instanceof File && file.size > 0) {
    const doc = await uploadCaseDocument({
      caseId: created.id,
      file,
      kind: "original",
      uploadedBy: actor.id,
    });
    await processDocumentOcr(doc.id, created.id);
  }

  const voice = formData.get("voice");
  if (voice instanceof File && voice.size > 0) {
    const doc = await uploadCaseDocument({
      caseId: created.id,
      file: voice,
      kind: "attachment",
      uploadedBy: actor.id,
    });
    const transcript = await transcribeAndStore(created.id, doc.id, voice);
    if (!d.complaintText && transcript) {
      await db
        .update(grievanceCases)
        .set({ complaintText: transcript, updatedAt: new Date() })
        .where(eq(grievanceCases.id, created.id));
    }
  }

  revalidatePath("/office/registration");
  redirect(`/office/registration/${created.id}`);
}
