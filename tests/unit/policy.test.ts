import { describe, it, expect } from "vitest";
import { policyFor } from "@/lib/policy";

describe("policyFor", () => {
  it("matches police grievances", () => {
    expect(policyFor("Police", "No FIR registered")?.title).toMatch(/Police/i);
  });

  it("matches civic services", () => {
    expect(policyFor("Municipal", "Water supply")?.title).toMatch(/Civic/i);
  });

  it("matches vulnerable-group topics via subject", () => {
    expect(policyFor("General", "women safety harassment")?.title).toMatch(/Vulnerable/i);
  });

  it("returns null when nothing matches", () => {
    expect(policyFor("Taxation", "GST refund")).toBeNull();
  });
});
