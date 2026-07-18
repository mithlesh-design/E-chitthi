import { put } from "@vercel/blob";
import { db } from "@/db/client";
import { caseDocuments } from "@/db/schema";
import { recordAudit } from "@/lib/audit";

type DocumentKind = "original" | "attachment" | "signed_letter" | "response_document";

/* Uploads a file to Vercel Blob and records a case_document. The original is
   stored intact; OCR text is written separately by lib/ocr.ts. Requires
   BLOB_READ_WRITE_TOKEN (auto-provisioned on Vercel; add to .env.local locally). */
export async function uploadCaseDocument(params: {
  caseId: string;
  file: File;
  kind: DocumentKind;
  uploadedBy?: string;
}) {
  const { caseId, file, kind, uploadedBy } = params;

  const blob = await put(`cases/${caseId}/${file.name}`, file, {
    access: "public",
    addRandomSuffix: true,
  });

  const [doc] = await db
    .insert(caseDocuments)
    .values({
      caseId,
      kind,
      storageUrl: blob.url,
      mimeType: file.type || null,
      originalFilename: file.name,
      uploadedBy: uploadedBy ?? null,
    })
    .returning();

  await recordAudit({
    entityType: "case_document",
    entityId: doc.id,
    caseId,
    action: "document.upload",
    actorType: "human",
    actorUserId: uploadedBy ?? null,
    after: { kind, filename: file.name },
  });

  return doc;
}
