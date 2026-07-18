import { db } from "@/db/client";
import { aiInferences } from "@/db/schema";
import { recordAudit } from "@/lib/audit";

/* Voice-note / call transcription. Wire a speech-to-text provider here (e.g. AI
   SDK experimental_transcribe with a Whisper-class model via the gateway). Until
   configured it returns a placeholder so the voice-intake pipeline
   (upload → transcript → complaint text) is exercisable end to end. */

const MODEL_VERSION = "transcribe-stub-0.1";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function transcribeAudio(file: File): Promise<{ text: string; aiUsed: boolean }> {
  return {
    text: "[Voice note received — transcription pending speech-to-text provider configuration.]",
    aiUsed: false,
  };
}

export async function transcribeAndStore(caseId: string, documentId: string, file: File) {
  const { text, aiUsed } = await transcribeAudio(file);

  await db.insert(aiInferences).values({
    caseId,
    type: "transcription",
    inputRef: documentId,
    output: { text, aiUsed },
    confidence: aiUsed ? 0.9 : 0,
    modelVersion: MODEL_VERSION,
  });
  await recordAudit({
    entityType: "case_document",
    entityId: documentId,
    caseId,
    action: "audio.transcribe",
    actorType: "machine",
    after: { aiUsed },
  });

  return text;
}
