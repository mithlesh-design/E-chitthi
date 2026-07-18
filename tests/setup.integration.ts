import { vi, beforeEach, afterAll } from "vitest";
import { resetDb, seedBaseline, closePool, SEEDED_USERS } from "./helpers/db";
import type { Role } from "@/lib/rbac";

/* ---------------------------------------------------------------- mock state
   Hoisted so the vi.mock factories below (which are hoisted above imports) can
   reference it. Exported so tests can flip AI failure mode. */
const H = vi.hoisted(() => {
  const session: { value: { user: Record<string, unknown> } | null } = { value: null };
  const ai = { throw: false };

  // Return a canned object matching whichever Zod schema the caller passed,
  // decided by inspecting its .shape keys (no import of app schemas needed).
  function canned(schema: { shape?: Record<string, unknown> } | undefined) {
    const keys = schema?.shape ? Object.keys(schema.shape) : [];
    if (keys.includes("suggestedDepartment")) {
      return {
        summary: "Citizen reports a police-related grievance requiring action.",
        category: "Police",
        subcategory: "FIR registration",
        suggestedDepartment: "Police Department",
        urgency: "high",
        urgencyReason: "Delayed action alleged.",
        missingInfo: ["Date of incident"],
        isAbusive: false,
        isNonGrievance: false,
        confidence: 0.9,
      };
    }
    if (keys.includes("recommendation")) {
      return {
        addressesComplaint: true,
        completeness: 0.8,
        relevance: 0.85,
        overall: 0.82,
        issues: [],
        recommendation: "accept_close",
      };
    }
    if (keys.includes("isAlreadyEnglish")) {
      return { detectedLanguage: "Hindi", translated: "[EN] Translated complaint text.", isAlreadyEnglish: false };
    }
    return {};
  }

  return { session, ai, canned };
});

export const aiState = H.ai;

vi.mock("@/auth", () => ({
  auth: vi.fn(async () => H.session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("ai", () => ({
  generateObject: vi.fn(async ({ schema }: { schema: { shape?: Record<string, unknown> } }) => {
    if (H.ai.throw) throw new Error("gateway down");
    return { object: H.canned(schema) };
  }),
  generateText: vi.fn(async () => {
    if (H.ai.throw) throw new Error("gateway down");
    return { text: "Dear Sir/Madam,\n\nCanned draft body for testing.\n\nYours faithfully,\nPublic Grievance Cell" };
  }),
}));

vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (pathname: string) => ({
    url: `https://blob.test/${pathname}`,
    pathname,
    contentType: "application/octet-stream",
  })),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));
vi.mock("server-only", () => ({}));

/* ------------------------------------------------------------- role controls */
export function withRole(role: Role, over: Record<string, unknown> = {}) {
  const u = SEEDED_USERS[role];
  if (!u) throw new Error(`Seeded user for role ${role} not found — call runs after seedBaseline`);
  H.session.value = { user: { id: u.id, role, departmentId: u.departmentId ?? null, ...over } };
  return u;
}

export function asAnon() {
  H.session.value = null;
}

/* --------------------------------------------------------------- lifecycle */
beforeEach(async () => {
  await resetDb();
  await seedBaseline();
  asAnon();
  aiState.throw = false;
});

afterAll(async () => {
  await closePool();
});
