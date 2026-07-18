import { describe, it, expect } from "vitest";
import { db } from "@/db/client";
import { caseStatusHistory, grievanceCases } from "@/db/schema";
import { getPublicCase } from "@/lib/citizen";
import { submitGrievance } from "@/app/actions/citizen";
import { makeCase } from "../helpers/factories";
import { makeFormData } from "../helpers/formdata";

const FORBIDDEN = ["note", "complaintText", "currentOwnerId", "actorType", "changedBy", "confidence", "output"];

function deepKeys(obj: unknown, acc: string[] = []): string[] {
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      acc.push(k);
      deepKeys(v, acc);
    }
  }
  return acc;
}

describe("citizen public-safe projection (#5)", () => {
  it("exposes only milestones — never internal notes/AI/officer identity", async () => {
    const c = await makeCase({ currentStatus: "forwarded", currentOwnerId: null });
    // internal status-history rows with notes + actor info that must NOT leak
    await db.insert(caseStatusHistory).values([
      { caseId: c.id, toStatus: "received", actorType: "human", note: "INTERNAL NOTE — do not expose" },
      { caseId: c.id, fromStatus: "registered", toStatus: "forwarded", actorType: "human", changedBy: null, note: "Officer routed" },
    ]);

    const pub = await getPublicCase(c.referenceNumber);
    expect(pub).not.toBeNull();
    expect(pub!.milestones.every((m) => Object.keys(m).sort().join() === "at,label")).toBe(true);

    const keys = new Set(deepKeys(pub));
    for (const forbidden of FORBIDDEN) {
      expect(keys.has(forbidden)).toBe(false);
    }
    // and the internal note text never appears anywhere in the serialized output
    expect(JSON.stringify(pub)).not.toContain("INTERNAL NOTE");
  });

  it("returns null for an unknown reference", async () => {
    expect(await getPublicCase("GRV/2026/999999")).toBeNull();
  });

  it("submitGrievance (public, no auth) creates a case", async () => {
    await submitGrievance(
      { error: null },
      makeFormData({
        senderName: "Ravi",
        mobile: "9800000002",
        title: "Pothole",
        complaintText: "Large pothole on main road.",
      })
    );
    const cases = await db.select().from(grievanceCases);
    expect(cases).toHaveLength(1);
    expect(cases[0].sourceChannel).toBe("web_portal");
  });
});
