import { describe, it, expect } from "vitest";
import { formatReferenceNumber } from "@/lib/reference";

describe("formatReferenceNumber", () => {
  it("zero-pads the sequence to 6 digits", () => {
    expect(formatReferenceNumber(2026, 1)).toBe("GRV/2026/000001");
    expect(formatReferenceNumber(2026, 42)).toBe("GRV/2026/000042");
  });

  it("matches the reference format regex", () => {
    expect(formatReferenceNumber(2026, 123456)).toMatch(/^GRV\/\d{4}\/\d{6}$/);
  });
});
