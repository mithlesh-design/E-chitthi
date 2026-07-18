import { describe, it, expect, beforeEach, vi } from "vitest";

const H = vi.hoisted(() => ({ throw: false }));

vi.mock("ai", () => ({
  generateObject: vi.fn(async () => {
    if (H.throw) throw new Error("gateway down");
    return {
      object: {
        summary: "s",
        category: "Police",
        subcategory: "FIR",
        suggestedDepartment: "Police Department",
        urgency: "high",
        urgencyReason: "r",
        missingInfo: [],
        isAbusive: false,
        isNonGrievance: false,
        confidence: 0.9,
      },
    };
  }),
  generateText: vi.fn(async () => {
    if (H.throw) throw new Error("gateway down");
    return { text: "AI-polished letter body." };
  }),
}));

import { generateTriage } from "@/lib/ai/triage";
import { generateDraftBody } from "@/lib/ai/draft";
import { getTemplate } from "@/lib/templates";

beforeEach(() => {
  H.throw = false;
});

describe("generateTriage", () => {
  it("returns a structured suggestion with confidence on success", async () => {
    const r = await generateTriage({ title: "t", complaintText: "c", ocrText: null, district: "Central" });
    expect(r).not.toBeNull();
    expect(r!.confidence).toBe(0.9);
    expect(r!.suggestedDepartment).toBe("Police Department");
  });

  it("returns null for empty input (no AI call)", async () => {
    const r = await generateTriage({ title: null, complaintText: null, ocrText: null, district: null });
    expect(r).toBeNull();
  });

  it("degrades to null when the gateway throws", async () => {
    H.throw = true;
    const r = await generateTriage({ title: "t", complaintText: "c", ocrText: null, district: null });
    expect(r).toBeNull();
  });
});

describe("generateDraftBody", () => {
  const template = getTemplate("forward_v1")!;
  const vars = { reference: "GRV/2026/000001", department: "Police", subject: "S", intakeDate: "1 Jan", complainant: "A", district: "Central", summary: "sum" };

  it("uses the AI text on success", async () => {
    const r = await generateDraftBody({ template, vars });
    expect(r.aiUsed).toBe(true);
    expect(r.body).toBe("AI-polished letter body.");
  });

  it("falls back to the rendered template when the gateway throws", async () => {
    H.throw = true;
    const r = await generateDraftBody({ template, vars });
    expect(r.aiUsed).toBe(false);
    expect(r.body).toContain("GRV/2026/000001");
    expect(r.body).not.toContain("{{reference}}");
  });
});
