import { describe, it, expect } from "vitest";
import {
  canTransition,
  allowedTransitions,
  CITIZEN_MILESTONE,
  STATUS_LABEL,
} from "@/lib/case-status";

describe("case-status machine", () => {
  it("allows registered → under_review and under_review → forwarded", () => {
    expect(canTransition("registered", "under_review")).toBe(true);
    expect(canTransition("under_review", "forwarded")).toBe(true);
  });

  it("forwarded never transitions directly to closed (no auto-close)", () => {
    expect(canTransition("forwarded", "closed")).toBe(false);
    expect(allowedTransitions("forwarded").map((t) => t.to)).not.toContain("closed");
  });

  it("closure is reachable only from under_review and action_received", () => {
    expect(canTransition("under_review", "closed")).toBe(true);
    expect(canTransition("action_received", "closed")).toBe(true);
    expect(canTransition("received", "closed")).toBe(false);
  });

  it("closed can be reopened", () => {
    expect(canTransition("closed", "reopened")).toBe(true);
  });

  it("exposes a citizen milestone + status label for every status", () => {
    for (const s of [
      "received",
      "registered",
      "under_review",
      "forwarded",
      "awaiting_dept_response",
      "action_received",
      "closed",
      "reopened",
    ] as const) {
      expect(typeof CITIZEN_MILESTONE[s]).toBe("string");
      expect(typeof STATUS_LABEL[s]).toBe("string");
    }
  });
});
