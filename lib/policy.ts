/* Minimal policy knowledge base used to ground AI-drafted correspondence so
   letters stay consistent with office policy. Keyed loosely by category; a real
   deployment would source these from an admin-managed policy library. */

type Policy = { match: RegExp; title: string; text: string };

const POLICIES: Policy[] = [
  {
    match: /police|fir|law/i,
    title: "Police grievance handling",
    text: "Police-related grievances must be forwarded to the jurisdictional Superintendent of Police with a request to register/act within 15 days. Do not comment on the merits; request an action-taken report.",
  },
  {
    match: /municipal|water|sanitation|streetlight|road/i,
    title: "Civic services",
    text: "Civic complaints are forwarded to the Municipal Commissioner. Reference the applicable citizen service charter timeline (typically 7 working days) and request status on rectification.",
  },
  {
    match: /women|safety|harassment|senior|disability/i,
    title: "Vulnerable-group priority",
    text: "Grievances involving women's safety, senior citizens, or persons with disabilities are treated as priority. Mark urgency and request expedited action with a shorter response window.",
  },
];

export function policyFor(category?: string | null, subject?: string | null): Policy | null {
  const hay = `${category ?? ""} ${subject ?? ""}`;
  return POLICIES.find((p) => p.match.test(hay)) ?? null;
}
