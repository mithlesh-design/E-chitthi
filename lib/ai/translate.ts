import { generateObject } from "ai";
import { z } from "zod";
import { db } from "@/db/client";
import { aiInferences } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { TRIAGE_MODEL } from "@/lib/ai/triage";

/* Translates a complaint into English for staff who don't read the source
   language. Detected language + translation are stored as an AIInference so the
   original is never overwritten. */

const schema = z.object({
  detectedLanguage: z.string(),
  translated: z.string(),
  isAlreadyEnglish: z.boolean(),
});

export async function translateAndStore(caseId: string, text: string) {
  if (!text.trim()) return null;
  try {
    const { object } = await generateObject({
      model: TRIAGE_MODEL,
      schema,
      system:
        "You translate citizen grievances into clear English for government staff. Preserve meaning and names; do not summarize or omit.",
      prompt: text,
    });

    await db.insert(aiInferences).values({
      caseId,
      type: "translation",
      output: object,
      confidence: 1,
      modelVersion: TRIAGE_MODEL,
    });
    await recordAudit({
      entityType: "grievance_case",
      entityId: caseId,
      caseId,
      action: "translation.generate",
      actorType: "machine",
      after: { detectedLanguage: object.detectedLanguage },
    });
    return object;
  } catch (err) {
    console.error("Translation failed:", err);
    return null;
  }
}
