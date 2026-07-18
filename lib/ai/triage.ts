import { generateObject } from "ai";
import { z } from "zod";

/* AI triage via Vercel AI Gateway → Claude. Plain "provider/model" string
   routes through the gateway (needs AI_GATEWAY_API_KEY, or Vercel OIDC in prod).
   Every field is a *suggestion*: the officer confirms or overrides, and the
   result is persisted as an AIInference with confidence + model version. */

export const TRIAGE_MODEL = process.env.TRIAGE_MODEL ?? "anthropic/claude-sonnet-5";

export const triageSchema = z.object({
  summary: z.string().describe("3 to 5 line neutral summary of the complaint"),
  category: z.string().describe("Best-fit grievance category"),
  subcategory: z.string().describe("More specific subcategory"),
  suggestedDepartment: z.string().describe("Department that should handle this"),
  urgency: z.enum(["low", "normal", "high", "urgent"]),
  urgencyReason: z.string(),
  missingInfo: z.array(z.string()).describe("Information needed but absent"),
  isAbusive: z.boolean(),
  isNonGrievance: z.boolean().describe("True if this is spam / not an actual grievance"),
  confidence: z.number().min(0).max(1).describe("Your confidence in this triage, 0 to 1"),
});

export type TriageResult = z.infer<typeof triageSchema>;

const SYSTEM = `You are a triage assistant for a government public-grievance office.
You help staff by summarizing and classifying complaints. You never make final
decisions — a human officer reviews and approves everything. Be neutral, factual,
and conservative. If the text is unclear or incomplete, lower your confidence and
list what is missing. Do not invent facts not present in the complaint.`;

export async function generateTriage(input: {
  title?: string | null;
  complaintText?: string | null;
  ocrText?: string | null;
  district?: string | null;
}): Promise<TriageResult | null> {
  const body = [
    input.title ? `Subject: ${input.title}` : "",
    input.district ? `District: ${input.district}` : "",
    input.complaintText ? `Complaint:\n${input.complaintText}` : "",
    input.ocrText ? `OCR text:\n${input.ocrText}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  if (!body.trim()) return null;

  try {
    const { object } = await generateObject({
      model: TRIAGE_MODEL,
      schema: triageSchema,
      system: SYSTEM,
      prompt: body,
    });
    return object;
  } catch (err) {
    console.error("Triage generation failed:", err);
    return null;
  }
}
