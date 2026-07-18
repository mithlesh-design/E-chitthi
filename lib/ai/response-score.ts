import { generateObject } from "ai";
import { z } from "zod";
import { db } from "@/db/client";
import { aiInferences } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { TRIAGE_MODEL } from "@/lib/ai/triage";

/* Scores a department's action-taken report against the original complaint so
   the officer can judge, before accepting and closing, whether the response
   actually addresses the grievance. Advisory only — the officer decides. */

export const responseScoreSchema = z.object({
  addressesComplaint: z.boolean(),
  completeness: z.number().min(0).max(1).describe("How complete the action is, 0 to 1"),
  relevance: z.number().min(0).max(1).describe("How relevant to the complaint, 0 to 1"),
  overall: z.number().min(0).max(1),
  issues: z.array(z.string()).describe("Gaps or concerns in the response"),
  recommendation: z.enum(["accept_close", "seek_more", "reject"]),
});

export type ResponseScore = z.infer<typeof responseScoreSchema>;

const SYSTEM = `You review a government department's action-taken report against a
citizen's grievance. Judge whether the report genuinely resolves the complaint.
Be strict but fair. You never decide — you advise a human officer.`;

export async function scoreAndStoreResponse(params: {
  caseId: string;
  complaintText: string | null;
  actionTaken: string;
}): Promise<ResponseScore | null> {
  try {
    const { object } = await generateObject({
      model: TRIAGE_MODEL,
      schema: responseScoreSchema,
      system: SYSTEM,
      prompt: `Complaint:\n${params.complaintText ?? "(not captured)"}\n\nDepartment action taken:\n${params.actionTaken}`,
    });

    await db.insert(aiInferences).values({
      caseId: params.caseId,
      type: "response_score",
      output: object,
      confidence: object.overall,
      modelVersion: TRIAGE_MODEL,
    });
    await recordAudit({
      entityType: "grievance_case",
      entityId: params.caseId,
      caseId: params.caseId,
      action: "response.score",
      actorType: "machine",
      after: { overall: object.overall, recommendation: object.recommendation },
    });
    return object;
  } catch (err) {
    console.error("Response scoring failed:", err);
    return null;
  }
}
