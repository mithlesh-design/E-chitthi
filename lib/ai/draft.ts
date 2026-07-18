import { generateText } from "ai";
import { TRIAGE_MODEL } from "@/lib/ai/triage";
import { renderTemplate, type LetterTemplate } from "@/lib/templates";

/* AI-assisted drafting. Starts from an approved template + case data and returns
   a polished draft the officer edits before approval. Falls back to a plain
   template render if the gateway is unavailable — drafting must never block. */

const SYSTEM = `You draft official government correspondence for a public grievance
office. Keep the approved template's structure and formal tone. Fill placeholders
from the provided data only — never invent facts. Output the letter body only,
no preamble or commentary.`;

export async function generateDraftBody(params: {
  template: LetterTemplate;
  vars: Record<string, string>;
  policy?: { title: string; text: string } | null;
}): Promise<{ body: string; aiUsed: boolean }> {
  const base = renderTemplate(params.template.body, params.vars);
  const policyBlock = params.policy
    ? `\n\nApplicable office policy — "${params.policy.title}":\n${params.policy.text}\nEnsure the letter is consistent with this policy (timelines, addressee, tone).`
    : "";

  try {
    const { text } = await generateText({
      model: TRIAGE_MODEL,
      system: SYSTEM,
      prompt: `Approved template (already filled with case data):\n\n${base}${policyBlock}\n\nReturn a clean, correctly formatted final letter body. Do not add facts beyond the data and policy given.`,
    });
    return { body: text.trim() || base, aiUsed: true };
  } catch (err) {
    console.error("Draft generation failed, using template render:", err);
    return { body: base, aiUsed: false };
  }
}
