import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { caseDocuments, aiInferences } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { LOW_CONFIDENCE_THRESHOLD } from "@/lib/constants";

/* OCR + extraction stub. In production this calls a cloud/on-prem OCR + an LLM
   extraction pass. Here it produces a deterministic placeholder so the pipeline,
   confidence handling, and manual-verification flagging are exercisable without
   external services. Swap `runExtraction` for the real provider in Phase 1. */

export { LOW_CONFIDENCE_THRESHOLD };

export type ExtractedFields = {
  title?: string;
  complaintText?: string;
  category?: string;
  subcategory?: string;
  district?: string;
  language?: string;
  senderName?: string;
  mobile?: string;
};

export type ExtractionResult = {
  ocrText: string;
  language: string;
  confidence: number;
  fields: ExtractedFields;
  needsManualVerification: boolean;
};

const MODEL_VERSION = "ocr-stub-0.1";

async function runExtraction(): Promise<ExtractionResult> {
  // deterministic low-confidence stub — forces the manual-verification path
  const confidence = 0.55;
  return {
    ocrText: "[OCR stub] Original document text will appear here once OCR is wired.",
    language: "unknown",
    confidence,
    fields: {},
    needsManualVerification: confidence < LOW_CONFIDENCE_THRESHOLD,
  };
}

/* Runs extraction for a document, stores OCR text + confidence on the document
   (separate from the original), and records an AIInference row. Returns the
   result so the intake action can prefill the validation form. */
export async function processDocumentOcr(documentId: string, caseId: string) {
  const result = await runExtraction();

  await db
    .update(caseDocuments)
    .set({
      ocrText: result.ocrText,
      ocrConfidence: result.confidence,
      languageDetected: result.language,
    })
    .where(eq(caseDocuments.id, documentId));

  await db.insert(aiInferences).values({
    caseId,
    type: "ocr_cleanup",
    inputRef: documentId,
    output: { fields: result.fields, ocrText: result.ocrText },
    confidence: result.confidence,
    modelVersion: MODEL_VERSION,
  });

  await recordAudit({
    entityType: "case_document",
    entityId: documentId,
    caseId,
    action: "ocr.extract",
    actorType: "machine",
    after: { confidence: result.confidence, needsManualVerification: result.needsManualVerification },
  });

  return result;
}
