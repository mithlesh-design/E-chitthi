# E-Chitthi — Build Plan & Roadmap

> AI-assisted public grievance case management platform. Full 3-phase roadmap.
> Stack: Next.js full-stack on Vercel · Postgres (Neon) · Vercel Blob · AI SDK v6 → Claude.
> Posture: prototype/demo first, architected for on-prem/gov-cloud later.

---

## 1. Architecture (modular: workflow / AI / communication separated)

```
apps/web (Next.js App Router)
├── (office)   → clerk, assistant, officer, section-officer, signatory, admin, leadership
├── (dept)     → department portal (nodal officer, case handler)
├── (citizen)  → public submission + status portal
└── api        → route handlers / server actions

services (logical modules, single deploy for MVP)
├── case          case lifecycle, status machine, assignment
├── workflow      rules engine (admissibility, jurisdiction, duplicate threshold, escalation triggers)
├── iam           users, roles, fine-grained permissions
├── document      upload, storage (Blob), versioning, OCR orchestration
├── notification  email / SMS / OTP, citizen milestones
├── audit         immutable audit events (machine vs human separated)
├── sla           timers, reminders, escalation chain
└── ai            OCR cleanup, summarize, classify, dedupe/cluster, draft, search   [all confidence-scored]

data
├── PostgreSQL    transactional records + full-text search (MVP)
└── Vercel Blob   scans, attachments, signed letters
```

**Case status machine (single source of truth):**
`Received → Registered → Under review → Forwarded to department → Awaiting department response
→ Action received → Closed` (+ `Reopened`). A case never auto-closes on forwarding — closure is
policy-gated and human-approved.

---

## 2. Core data model (entities)

User, Role, Department, GrievanceCase, CaseDocument, CaseCommunication, CaseStatusHistory,
CaseAssignment, CaseAction, CaseGroup, CaseResponse, Citizen, Notification, Template, SLAConfig,
EscalationRule, AuditEvent, AIInference.

`GrievanceCase` min fields: case_id, reference_number, citizen_id, source_channel, intake_datetime,
received_office, title, complaint_text, language, category, subcategory, department_id, district,
priority, urgency_flag, duplicate_parent_id, group_id, current_status, current_owner_id,
current_department_id, closure_reason, created_at, updated_at.

`AIInference` always: {type, output, confidence, model_version, timestamp, human_override, version}.

---

## 3. Phase / Milestone roadmap

### Phase 1 — MVP (make intake, registration, routing, dispatch digital)
| M | Milestone | Ships |
|---|-----------|-------|
| M1 | System foundation | Auth + roles, department master data, GrievanceCase schema, file upload/storage, dashboard shell, audit logging framework |
| M2 | Intake & registration | Intake forms, physical scan upload, email ingestion, OCR pipeline, metadata validation UI, grievance ID + QR |
| M3 | Triage & workbench | AI summary, category/department recommendation, duplicate matching, role-based queues, case detail workbench (timeline-centered) |
| M4 | Drafting, approval, dispatch | Template engine, letter drafting UI, approval states, digital signature, dispatch service + log, citizen acknowledgment/status notifications |

**Phase 1 solves:** removes paper registers, faster digital records, less reading burden (summaries),
standardized forwarding. **Does not yet solve:** true end-to-end dept compliance, cross-dept API tracking.

### Phase 2 — Follow-up & visibility (the real success factor)
| M | Milestone | Ships |
|---|-----------|-------|
| M5 | Department tracking | Department portal, response upload, interim/final status updates, SLA engine, reminders + escalations |
| M6a | Citizen + reopen | Citizen status lookup (ID / mobile+OTP), clarification workflow, reopen requests, department performance dashboard |

### Phase 3 — AI at scale
| M | Milestone | Ships |
|---|-----------|-------|
| M6b | Analytics & clustering | Duplicate clustering, topic/trend analysis, AI briefing pack, smart batch forwarding, common covering letter, response quality scoring, staff search assistant, multilingual, voice/call transcription |

---

## 4. Modules & acceptance criteria (key gates)
- **Intake:** every intake → 1 unique grievance ID; no case without source channel + received timestamp; physical & email unify into one record.
- **OCR/extraction:** OCR stored separately from original; low-confidence auto-flagged for manual verification; human edits versioned.
- **Classification:** AI never auto-closes; reviewer overrides everything; each suggestion stored w/ confidence + version.
- **Workbench:** officer acts without leaving; timeline shows all changes/comms/dispatches.
- **Template/drafting:** output traceable to case data; no dispatch without approval state.
- **Dispatch/signature:** each dispatch = immutable audit entry; signed copy stored on case.
- **Department portal:** cannot close task without action note; originating office sees live status.
- **Citizen portal:** never sees internal notes; always sees latest public-safe milestone.
- **SLA:** timers pause/resume only per configured rule; every escalation logged + visible.
- **Reporting:** filter by date/department/district/category/status/officer; reconciles with case data.

## 5. Non-functional
RBAC + fine-grained permissions, encryption at rest/in transit, PII access restrictions, immutable
audit, record retention. Search < 2s on indexed queries, async OCR/AI, queue-based peak handling,
idempotent intake APIs, retry-safe jobs. Every AI output carries confidence + timestamp + model version.

## 6. Top risks → mitigations
- Bad OCR on handwriting → review queue, confidence thresholds, correction UI.
- Wrong dept prediction → routing always human-approved.
- Departments don't update → **portal + reminders + escalation + leadership dashboard pressure** (Phase 2 priority).
- Staff distrust AI → show source text + editable summary + confidence.
- Over-automation in sensitive cases → policy-based human review gates.
- "Just a registry tool" → prioritize the tracking/response layer early.

## 7. Immediate next steps (M1)
1. `create-next-app` (TS, Tailwind, App Router) + shadcn/ui init + design tokens.
2. Provision Neon Postgres via Vercel Marketplace; wire ORM + schema for the 18 entities.
3. Auth.js with role model + route-group guards (office / dept / citizen).
4. Audit-event write helper used by every mutation from day one.
5. Dashboard shell with role-based queues + design system applied.
