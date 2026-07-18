/* Approved template library. Government correspondence must be traceable to a
   template + case data. Placeholders use {{var}}. AI drafting starts from these;
   the officer edits before approval. Seed these into the templates table for a
   full library; the composer also works from these in-code defaults. */

export type TemplateType =
  | "forwarding_letter"
  | "clarification_request"
  | "closure_communication"
  | "reminder_notice"
  | "common_covering_letter";

export type LetterTemplate = {
  key: string;
  type: TemplateType;
  name: string;
  subject: string;
  body: string;
  variables: string[];
};

export const TEMPLATES: LetterTemplate[] = [
  {
    key: "forward_v1",
    type: "forwarding_letter",
    name: "Forwarding letter to department",
    subject: "Forwarding of grievance {{reference}} for necessary action",
    body: `To,\nThe Nodal Officer, {{department}}\n\nSubject: {{subject}}\n\nA grievance (Ref: {{reference}}) received on {{intakeDate}} from {{complainant}} of {{district}} is forwarded herewith for examination and necessary action.\n\nGist: {{summary}}\n\nYou are requested to take appropriate action and report the action taken within the stipulated period.\n\nYours faithfully,\nPublic Grievance Cell`,
    variables: ["department", "subject", "reference", "intakeDate", "complainant", "district", "summary"],
  },
  {
    key: "clarify_v1",
    type: "clarification_request",
    name: "Clarification request to citizen",
    subject: "Clarification required for your grievance {{reference}}",
    body: `Dear {{complainant}},\n\nWith reference to your grievance (Ref: {{reference}}), the following information is required to process it further:\n\n{{missingInfo}}\n\nPlease respond at the earliest so that action can proceed.\n\nRegards,\nPublic Grievance Cell`,
    variables: ["complainant", "reference", "missingInfo"],
  },
  {
    key: "closure_v1",
    type: "closure_communication",
    name: "Closure communication",
    subject: "Closure of your grievance {{reference}}",
    body: `Dear {{complainant}},\n\nYour grievance (Ref: {{reference}}) has been closed.\n\nOutcome: {{outcome}}\n\nIf you are not satisfied, you may request a reopening as per policy.\n\nRegards,\nPublic Grievance Cell`,
    variables: ["complainant", "reference", "outcome"],
  },
  {
    key: "covering_v1",
    type: "common_covering_letter",
    name: "Common covering letter (batch)",
    subject: "Forwarding of {{count}} grievances regarding {{category}}",
    body: `To,\nThe Nodal Officer, {{department}}\n\nSubject: Grouped grievances — {{category}}\n\nA batch of {{count}} grievances concerning {{category}} is forwarded herewith for examination and necessary action. The individual grievance references are enclosed.\n\nYou are requested to take appropriate action on each and report the action taken within the stipulated period.\n\nYours faithfully,\nPublic Grievance Cell`,
    variables: ["department", "count", "category"],
  },
  {
    key: "reminder_v1",
    type: "reminder_notice",
    name: "Reminder to department",
    subject: "Reminder: action pending on grievance {{reference}}",
    body: `To,\nThe Nodal Officer, {{department}}\n\nThe grievance (Ref: {{reference}}) forwarded on {{forwardedDate}} is still pending. You are requested to expedite action and report the status.\n\nPublic Grievance Cell`,
    variables: ["department", "reference", "forwardedDate"],
  },
];

export function templatesByType(type: TemplateType): LetterTemplate[] {
  return TEMPLATES.filter((t) => t.type === type);
}

export function getTemplate(key: string): LetterTemplate | undefined {
  return TEMPLATES.find((t) => t.key === key);
}

export function renderTemplate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? `{{${k}}}`);
}
