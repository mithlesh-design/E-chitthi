# E-Chitthi — AI-Assisted Public Grievance Management Platform

## What this is
A government-grade **grievance case management platform**, not an autonomous AI complaint handler.
Workflow automation is primary; AI is assistive. The single most important success factor is
**reliable action-status visibility after a complaint is forwarded to a department** — if that
layer is weak, the product fails regardless of AI quality.

## Non-negotiable product principles
1. Workflow first, AI second.
2. Human approval for anything official, signed, or sensitive (routing, closure, dispatch, escalation).
3. Every complaint has one unique case lifecycle (one grievance ID).
4. Every AI output is editable, confidence-scored, and versioned; suggestions are shown as suggestions.
5. Handle both digital-native and paper-origin complaints (OCR pipeline).
6. Every step is auditable; audit trail separates machine suggestion from human decision.
7. Citizen communication is plain, milestone-based, and never exposes internal notes.
8. Department accountability is measured via SLA + escalation logic.

## AI boundaries
- **AI may:** OCR cleanup, extraction, summarization, category/department suggestion, duplicate/cluster
  detection, recommended next action, draft letters/reminders, search, response summarization.
- **AI may NOT have final authority over:** legal/official decisions, routing in high-risk cases,
  rejecting complaints, closure in sensitive cases, escalation with political/legal consequence,
  any signature-bearing outgoing communication.

## Stack (prototype/demo posture — designed for on-prem later)
- **Framework:** Next.js (App Router) — UI + Route Handlers/Server Actions. TypeScript, no `any`.
- **DB:** PostgreSQL via Vercel Marketplace (Neon). **Drizzle ORM (locked)** — see `db/schema.ts`.
- **Object storage:** Vercel Blob (scans, attachments, signed letters).
- **Auth:** Role-based; NextAuth/Auth.js for prototype.
- **AI:** Vercel AI SDK v6 through AI Gateway → Claude (`anthropic/claude-...`). Cloud OCR for demo.
- **Queue:** async jobs (OCR/AI) — start with Vercel background functions/cron; Queues later.
- **Search:** Postgres full-text for MVP; OpenSearch later.
- **UI:** Tailwind + shadcn/ui.

## Design system (from ui-ux-pro-max)
- **Pattern:** Trust & Authority; **Style:** Data-Dense Dashboard (light + dark).
- **Colors:** primary `#1E40AF`, secondary `#3B82F6`, accent/CTA `#D97706`, bg `#F8FAFC`,
  fg `#1E3A8A`, muted `#E9EEF6`, border `#DBEAFE`, destructive `#DC2626`. Use semantic tokens only.
- **Type:** Body **Fira Sans**; data/mono **Fira Code**. (Institutional sans like IBM Plex acceptable
  for headings.) Base 16px, tabular figures for IDs/dates/timers.
- **UX rules:** timeline is the center of the case page; document viewer sits beside extracted summary;
  low-confidence AI outputs visually flagged; every critical action has confirmation + audit capture;
  search supports grievance ID, mobile, sender, subject, department, status.

## Build order (authoritative)
1. Data model + auth  2. Intake + document pipeline  3. Case workbench
4. Routing + correspondence  5. Department portal  6. Citizen status portal
7. SLA + analytics  8. AI enhancements + clustering

## Conventions
- Functional components; hooks in `hooks/` when reused. `StyleSheet`/inline rules are RN-only; this is web → Tailwind.
- No explanatory comments unless the WHY is non-obvious.
- Prefer editing existing files over creating new ones.
- All AI inferences persisted with `{confidence, model_version, timestamp, human_override}`.

## Known limitations (prototype)
- **neon-http has no transactions.** Multi-step mutations (dispatch/route, batch-forward,
  postResponse, intake) run as sequential HTTP statements — a mid-sequence failure can leave a
  case partially updated. For production, switch `db/client.ts` to `drizzle-orm/neon-serverless`
  (Pool) and wrap these in `db.transaction`. Reference-number allocation retries on the unique
  constraint to tolerate the intake race.
- OCR and voice transcription are deterministic stubs — swap for real providers (`lib/ocr.ts`,
  `lib/ai/transcribe.ts`).
- Citizen lookup is by grievance ID (mobile+OTP is stubbed — needs an SMS gateway).
