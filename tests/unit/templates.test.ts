import { describe, it, expect } from "vitest";
import { renderTemplate, getTemplate, templatesByType } from "@/lib/templates";

describe("templates", () => {
  it("substitutes known placeholders and leaves unknown ones intact", () => {
    const out = renderTemplate("Ref {{reference}} for {{department}}, {{unknown}}", {
      reference: "GRV/2026/000001",
      department: "Police",
    });
    expect(out).toBe("Ref GRV/2026/000001 for Police, {{unknown}}");
  });

  it("looks up a template by key", () => {
    expect(getTemplate("forward_v1")?.type).toBe("forwarding_letter");
    expect(getTemplate("nonexistent")).toBeUndefined();
  });

  it("filters templates by type", () => {
    const forwarding = templatesByType("forwarding_letter");
    expect(forwarding.length).toBeGreaterThan(0);
    expect(forwarding.every((t) => t.type === "forwarding_letter")).toBe(true);
  });
});
