import "dotenv/config";
import { sql } from "drizzle-orm";
import { hash } from "bcryptjs";
import { db } from "./client";
import {
  roles,
  departments,
  users,
  citizens,
  caseGroups,
  grievanceCases,
  caseDocuments,
  templates,
  caseCommunications,
  caseStatusHistory,
  caseAssignments,
  caseActions,
  caseResponses,
  slaConfigs,
  escalationRules,
  caseSlaTimers,
  notifications,
  aiInferences,
} from "./schema";
import { ROLES, ROLE_PERMISSIONS, type Role } from "../lib/rbac";
import { TEMPLATES } from "../lib/templates";
import { formatReferenceNumber } from "../lib/reference";

/* ------------------------------------------------------------------ helpers */
const rnd = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: readonly T[]): T => a[rnd(a.length)];
const chance = (p: number) => Math.random() < p;
const now = Date.now();
const daysAgo = (d: number) => new Date(now - d * 86400_000);
function timeline(intake: Date, steps: number): Date[] {
  const span = now - intake.getTime();
  const out: Date[] = [];
  for (let i = 1; i <= steps; i++) out.push(new Date(intake.getTime() + (span * i) / (steps + 0.5)));
  return out;
}
async function insertChunked<T>(table: Parameters<typeof db.insert>[0], rows: T[]) {
  for (let i = 0; i < rows.length; i += 400) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.insert(table).values(rows.slice(i, i + 400) as any);
  }
}

const FIRST = ["Aarav","Vivaan","Aditya","Arjun","Sai","Reyansh","Krishna","Ishaan","Rohan","Asha","Sunita","Meena","Priya","Kavita","Anita","Deepa","Neha","Pooja","Ritu","Imran","Fatima","Rahul","Amit","Suresh","Ramesh","Lakshmi","Geeta","Vijay","Manoj","Farida"];
const LAST = ["Sharma","Verma","Gupta","Singh","Kumar","Reddy","Nair","Iyer","Das","Bose","Khan","Patel","Yadav","Mishra","Chauhan","Joshi","Menon","Rao","Pillai","Ghosh"];
const DISTRICTS = ["Central","North","South","East","West","Old City","Cantonment","Riverside","Industrial","Lakeside"];
const VULN = ["senior_citizen","women_safety","disability"];

const DEPTS = [
  { code: "POL", name: "Police Department" },
  { code: "MUN", name: "Municipal Corporation" },
  { code: "WAT", name: "Water Supply Board" },
  { code: "HLT", name: "Health Department" },
  { code: "EDU", name: "Education Department" },
  { code: "REV", name: "Revenue Department" },
  { code: "TRN", name: "Transport Department" },
  { code: "PWR", name: "Electricity Board" },
];
const CATS = [
  { c: "Police", dept: "POL", subs: ["FIR registration","Police verification","Harassment","Cybercrime"], subj: ["No FIR registered at the station","Delay in police verification for passport","Harassment complaint not acted upon","Online financial fraud not investigated"] },
  { c: "Municipal", dept: "MUN", subs: ["Sanitation","Streetlight","Roads","Encroachment"], subj: ["Garbage not collected for two weeks","Streetlight not working, area unsafe at night","Large potholes on the main road","Illegal encroachment blocking the footpath"] },
  { c: "Water", dept: "WAT", subs: ["Supply","Quality","Billing","Leakage"], subj: ["Irregular water supply for a week","Contaminated drinking water supplied","Excessive water bill received","Pipeline leakage flooding the street"] },
  { c: "Health", dept: "HLT", subs: ["Hospital","Sanitation","Medicines","Staff"], subj: ["No doctor available at the PHC","Unhygienic conditions in hospital ward","Essential medicines out of stock","Negligent behaviour by hospital staff"] },
  { c: "Education", dept: "EDU", subs: ["School","Scholarship","Infrastructure","Staff"], subj: ["School building in a state of disrepair","Scholarship amount not disbursed","No teachers posted at the school","Poor quality of mid-day meals"] },
  { c: "Revenue", dept: "REV", subs: ["Land records","Certificates","Mutation","Survey"], subj: ["Delay in land mutation for months","Income certificate application pending","Incorrect entry in land records","Land survey not conducted despite request"] },
  { c: "Transport", dept: "TRN", subs: ["License","Permits","Buses","Roads"], subj: ["Driving license issuance delayed","Public bus service highly irregular","Vehicle permit renewal pending","Rash driving by public transport bus"] },
  { c: "Electricity", dept: "PWR", subs: ["Supply","Billing","New connection","Faults"], subj: ["Frequent unscheduled power cuts","Grossly inflated electricity bill","New connection request pending for weeks","Transformer sparking, safety hazard"] },
];
const BODY_TAIL = [
  "Despite repeated visits to the office, no action has been taken so far.",
  "I request the authorities to look into this matter urgently.",
  "This has caused great hardship to my family and neighbours.",
  "Kindly resolve the issue at the earliest and inform me of the action taken.",
  "I have already submitted a written application but received no response.",
];
const CHANNELS = ["physical_letter","email","web_portal","mobile_app","assisted_entry","api_eoffice"] as const;
const PRIORITIES = ["low","normal","normal","high","high","urgent"] as const;

/* ------------------------------------------------------------------- main */
async function main() {
  console.log("Truncating…");
  await db.execute(
    sql.raw(
      `TRUNCATE roles,departments,users,citizens,case_groups,grievance_cases,case_documents,templates,case_communications,case_status_history,case_assignments,case_actions,case_responses,sla_configs,escalation_rules,case_sla_timers,notifications,audit_events,ai_inferences RESTART IDENTITY CASCADE`
    )
  );

  // roles
  const roleRows = await db
    .insert(roles)
    .values(Object.values(ROLES).map((name) => ({ name, description: name.replace(/_/g, " "), permissions: ROLE_PERMISSIONS[name] })))
    .returning({ id: roles.id, name: roles.name });
  const roleId = (n: Role) => roleRows.find((r) => r.name === n)!.id;

  // departments
  const deptRows = await db
    .insert(departments)
    .values(DEPTS.map((d, i) => ({ name: d.name, code: d.code, district: DISTRICTS[i % DISTRICTS.length], contactEmail: `${d.code.toLowerCase()}@gov.example`, portalEnabled: true })))
    .returning({ id: departments.id, code: departments.code });
  const deptByCode = new Map(deptRows.map((d) => [d.code, d.id]));

  // sla configs + escalation
  const slaRows = await db
    .insert(slaConfigs)
    .values([
      { departmentId: null, priority: "urgent", durationHours: 48 },
      { departmentId: null, priority: "high", durationHours: 120 },
      { departmentId: null, priority: null, durationHours: 168 },
      { departmentId: deptByCode.get("POL")!, priority: null, durationHours: 96 },
    ])
    .returning({ id: slaConfigs.id, priority: slaConfigs.priority });
  await db.insert(escalationRules).values([
    { slaConfigId: slaRows.find((s) => s.priority === null)!.id, level: 1, thresholdHours: 168, action: "notify_leadership" },
    { slaConfigId: slaRows.find((s) => s.priority === "high")!.id, level: 1, thresholdHours: 120, action: "notify_section_officer" },
  ]);

  // templates (library)
  const pw = await hash("password123", 10);
  await db.insert(templates).values(
    TEMPLATES.map((t) => ({ name: t.name, type: t.type, subjectTemplate: t.subject, bodyTemplate: t.body, variables: t.variables }))
  );

  // users — realistic across every role, all password123
  type U = { name: string; email: string; role: Role; deptCode?: string };
  const userSpec: U[] = [
    { name: "Demo Officer", email: "officer@echitthi.gov", role: ROLES.GRIEVANCE_OFFICER },
    { name: "Sunita Rao", email: "sunita.officer@echitthi.gov", role: ROLES.GRIEVANCE_OFFICER },
    { name: "Demo Signatory", email: "signatory@echitthi.gov", role: ROLES.SIGNATORY },
    { name: "R. Krishnan", email: "signatory2@echitthi.gov", role: ROLES.SIGNATORY },
    { name: "Anita Verma", email: "clerk1@echitthi.gov", role: ROLES.INWARD_CLERK },
    { name: "Manoj Yadav", email: "clerk2@echitthi.gov", role: ROLES.INWARD_CLERK },
    { name: "Deepa Nair", email: "assistant1@echitthi.gov", role: ROLES.GRIEVANCE_ASSISTANT },
    { name: "Rahul Das", email: "assistant2@echitthi.gov", role: ROLES.GRIEVANCE_ASSISTANT },
    { name: "S. Menon", email: "section@echitthi.gov", role: ROLES.SECTION_OFFICER },
    { name: "Office Admin", email: "admin@echitthi.gov", role: ROLES.OFFICE_ADMIN },
    { name: "District Collector", email: "leadership@echitthi.gov", role: ROLES.LEADERSHIP },
    { name: "Call Center Op", email: "support@echitthi.gov", role: ROLES.CITIZEN_SUPPORT },
  ];
  for (const d of DEPTS) {
    userSpec.push({ name: `${d.name} Nodal`, email: `${d.code === "POL" ? "police" : d.code.toLowerCase() + ".nodal"}@echitthi.gov`, role: ROLES.DEPT_NODAL, deptCode: d.code });
  }
  userSpec.push({ name: "Police Handler", email: "police.handler@echitthi.gov", role: ROLES.DEPT_HANDLER, deptCode: "POL" });
  userSpec.push({ name: "Municipal Handler", email: "mun.handler@echitthi.gov", role: ROLES.DEPT_HANDLER, deptCode: "MUN" });

  const userRows = await db
    .insert(users)
    .values(userSpec.map((u) => ({ name: u.name, email: u.email, passwordHash: pw, userType: (u.deptCode ? "department" : "internal") as "department" | "internal", roleId: roleId(u.role), departmentId: u.deptCode ? deptByCode.get(u.deptCode)! : null })))
    .returning({ id: users.id, email: users.email });
  const uid = (email: string) => userRows.find((u) => u.email === email)!.id;
  const officers = [uid("officer@echitthi.gov"), uid("sunita.officer@echitthi.gov")];
  const clerks = [uid("clerk1@echitthi.gov"), uid("clerk2@echitthi.gov")];
  const signatory = uid("signatory@echitthi.gov");
  const nodalByDept = new Map(DEPTS.map((d) => [d.code, uid(`${d.code === "POL" ? "police" : d.code.toLowerCase() + ".nodal"}@echitthi.gov`)]));

  // citizens
  const citizenRows = await db
    .insert(citizens)
    .values(
      Array.from({ length: 65 }, (_, i) => {
        const name = `${pick(FIRST)} ${pick(LAST)}`;
        const district = DISTRICTS[i % DISTRICTS.length];
        return {
          name,
          mobile: `9${(800000000 + i * 137 + rnd(90)).toString().slice(0, 9)}`,
          email: chance(0.6) ? `${name.split(" ")[0].toLowerCase()}${i}@example.com` : null,
          postalAddress: `${rnd(200) + 1}, ${pick(["MG Road","Station Road","Gandhi Nagar","Nehru Colony","Market Lane"])}, ${district}`,
          district,
          state: "Statewide",
          vulnerabilityFlags: chance(0.25) ? [pick(VULN)] : [],
        };
      })
    )
    .returning({ id: citizens.id });

  /* --------------------------------------------------------- cases + graph */
  const STATUS_PLAN: string[] = [
    ...Array(13).fill("received"),
    ...Array(12).fill("registered"),
    ...Array(15).fill("under_review"),
    ...Array(13).fill("forwarded"),
    ...Array(11).fill("awaiting_dept_response"),
    ...Array(8).fill("action_received"),
    ...Array(11).fill("closed"),
    ...Array(4).fill("reopened"),
  ];
  const CHAIN: Record<string, string[]> = {
    received: ["received"],
    registered: ["received", "registered"],
    under_review: ["received", "registered", "under_review"],
    forwarded: ["received", "registered", "under_review", "forwarded"],
    awaiting_dept_response: ["received", "registered", "under_review", "forwarded", "awaiting_dept_response"],
    action_received: ["received", "registered", "under_review", "forwarded", "awaiting_dept_response", "action_received"],
    closed: ["received", "registered", "under_review", "forwarded", "awaiting_dept_response", "action_received", "closed"],
    reopened: ["received", "registered", "under_review", "forwarded", "awaiting_dept_response", "action_received", "closed", "reopened"],
  };

  let seq = 0;
  const caseValues = STATUS_PLAN.map((status, i) => {
    const cat = pick(CATS);
    const subjIdx = rnd(cat.subj.length);
    const district = DISTRICTS[i % DISTRICTS.length];
    const priority = pick(PRIORITIES);
    const intake = daysAgo(2 + rnd(175));
    const isForwardedPlus = ["forwarded", "awaiting_dept_response", "action_received", "closed", "reopened"].includes(status);
    seq++;
    return {
      _status: status,
      _cat: cat,
      _intake: intake,
      referenceNumber: formatReferenceNumber(intake.getFullYear(), seq),
      citizenId: pick(citizenRows).id,
      sourceChannel: pick(CHANNELS as unknown as string[]) as (typeof CHANNELS)[number],
      intakeDatetime: intake,
      receivedOffice: pick(["Central Registry", "Collectorate", "Sub-division Office"]),
      title: cat.subj[subjIdx],
      complaintText: `${cat.subj[subjIdx]}. ${pick(BODY_TAIL)} ${pick(BODY_TAIL)}`,
      language: pick(["English", "Hindi", "English", "Marathi"]),
      category: status === "received" ? null : cat.c,
      subcategory: status === "received" ? null : pick(cat.subs),
      departmentId: isForwardedPlus ? deptByCode.get(cat.dept)! : null,
      district,
      priority,
      urgencyFlag: priority === "urgent" || chance(0.15),
      currentStatus: status as (typeof STATUS_PLAN)[number] as never,
      currentOwnerId: status === "received" ? null : pick(officers),
      currentDepartmentId: isForwardedPlus ? deptByCode.get(cat.dept)! : null,
      closureReason: status === "closed" ? (pick(["final_action_accepted", "office_disposal", "out_of_jurisdiction"]) as never) : null,
      closureNote: status === "closed" ? "Resolved and citizen informed." : null,
      closedBy: status === "closed" ? pick(officers) : null,
      closedAt: status === "closed" ? daysAgo(rnd(20)) : null,
      createdAt: intake,
      updatedAt: daysAgo(rnd(10)),
    };
  });

  const inserted = await db
    .insert(grievanceCases)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .values(caseValues.map(({ _status, _cat, _intake, ...v }) => v as any))
    .returning({ id: grievanceCases.id, referenceNumber: grievanceCases.referenceNumber });

  // accumulate children
  const histories: (typeof caseStatusHistory.$inferInsert)[] = [];
  const audits: (typeof auditEvents.$inferInsert)[] = [];
  const inferences: (typeof aiInferences.$inferInsert)[] = [];
  const docs: (typeof caseDocuments.$inferInsert)[] = [];
  const assigns: (typeof caseAssignments.$inferInsert)[] = [];
  const timers: (typeof caseSlaTimers.$inferInsert)[] = [];
  const comms: (typeof caseCommunications.$inferInsert)[] = [];
  const responses: (typeof caseResponses.$inferInsert)[] = [];
  const notifs: (typeof notifications.$inferInsert)[] = [];
  const actions: (typeof caseActions.$inferInsert)[] = [];
  const { auditEvents } = await import("./schema");

  caseValues.forEach((cv, i) => {
    const id = inserted[i].id;
    const chain = CHAIN[cv._status];
    const ts = timeline(cv._intake, chain.length);
    const deptId = cv.departmentId;
    const owner = cv.currentOwnerId ?? officers[0];

    chain.forEach((st, k) => {
      histories.push({ caseId: id, fromStatus: k ? (chain[k - 1] as never) : null, toStatus: st as never, actorType: "human", changedBy: st === "received" ? pick(clerks) : st.startsWith("await") || st === "action_received" ? nodalByDept.get(cv._cat.dept)! : owner, note: st === "received" ? "Intake created" : `Moved to ${st.replace(/_/g, " ")}`, createdAt: ts[k] });
    });

    audits.push({ entityType: "grievance_case", entityId: id, caseId: id, action: "intake.create", actorType: "human", actorUserId: pick(clerks), after: { referenceNumber: cv.referenceNumber }, createdAt: ts[0] });
    if (chain.includes("registered")) audits.push({ entityType: "grievance_case", entityId: id, caseId: id, action: "case.register", actorType: "human", actorUserId: pick(clerks), createdAt: ts[1] });

    // documents (scanned) for physical/email cases
    if (cv.sourceChannel === "physical_letter" || chance(0.3)) {
      docs.push({ caseId: id, kind: "original", storageUrl: `https://blob.test/cases/${id}/scan.pdf`, mimeType: "application/pdf", originalFilename: "complaint-scan.pdf", ocrText: "[OCR] Scanned complaint text captured for review.", ocrConfidence: 0.55 + Math.random() * 0.4, languageDetected: cv.language, uploadedBy: pick(clerks), createdAt: ts[0] });
      inferences.push({ caseId: id, type: "ocr_cleanup", inputRef: "scan.pdf", output: { confidence: 0.6 }, confidence: 0.55 + Math.random() * 0.4, modelVersion: "ocr-stub-0.1", createdAt: ts[0] });
    }
    // supporting attachment on some cases
    if (chance(0.35)) {
      docs.push({ caseId: id, kind: "attachment", storageUrl: `https://blob.test/cases/${id}/evidence.jpg`, mimeType: "image/jpeg", originalFilename: "evidence.jpg", uploadedBy: pick(clerks), createdAt: ts[0] });
    }
    // internal notes / queries so the audit + actions log looks lived-in
    if (cv._status !== "received" && chance(0.5)) {
      actions.push({ caseId: id, actionType: "internal_note", note: pick(["Reviewed and noted for records.", "Verified complainant contact details.", "Cross-checked with prior complaints."]), actorType: "human", performedBy: owner, createdAt: ts[Math.min(2, ts.length - 1)] });
    }
    if ((cv._status === "awaiting_dept_response" || cv._status === "forwarded") && chance(0.4)) {
      actions.push({ caseId: id, actionType: "query_back", note: "Queried the department for a status update.", actorType: "human", performedBy: owner, createdAt: ts[ts.length - 1] });
    }

    // AI triage inferences once under review
    if (chain.includes("under_review")) {
      const conf = 0.62 + Math.random() * 0.33;
      const at = ts[Math.min(2, ts.length - 1)];
      inferences.push({ caseId: id, type: "summary", output: { summary: `${cv._cat.c} grievance from ${cv.district}: ${cv.title}.` }, confidence: conf, modelVersion: "triage-mock-1", createdAt: at });
      inferences.push({ caseId: id, type: "category_suggestion", output: { category: cv._cat.c, subcategory: cv.subcategory }, confidence: conf, modelVersion: "triage-mock-1", createdAt: at });
      inferences.push({ caseId: id, type: "department_suggestion", output: { department: cv._cat.dept }, confidence: conf, modelVersion: "triage-mock-1", createdAt: at });
      if (chance(0.3)) inferences.push({ caseId: id, type: "duplicate_detection", output: { matches: rnd(3) }, confidence: 0.5 + Math.random() * 0.3, modelVersion: "triage-mock-1", createdAt: at });
      audits.push({ entityType: "grievance_case", entityId: id, caseId: id, action: "triage.generate", actorType: "machine", actorUserId: null, createdAt: at });
    }

    // forwarding letter + routing artifacts
    if (deptId) {
      const fwdAt = ts[3] ?? ts[ts.length - 1];
      comms.push({ caseId: id, type: "forwarding_letter", direction: "outbound", channel: pick(["official_email", "dept_portal", "eoffice"]) as never, targetDepartmentId: deptId, subject: `Forwarding of grievance ${cv.referenceNumber}`, body: `To the Nodal Officer,\n\nThe grievance regarding "${cv.title}" is forwarded for necessary action and an action-taken report.\n\nPublic Grievance Cell`, approvalState: "dispatched", createdBy: owner, approvedBy: owner, signedBy: signatory, dispatchedAt: fwdAt, createdAt: fwdAt });
      assigns.push({ caseId: id, assigneeDepartmentId: deptId, roleContext: "receiving_department", isPrimary: true, assignedBy: signatory, assignedAt: fwdAt });
      const hours = cv.priority === "urgent" ? 48 : cv.priority === "high" ? 120 : 168;
      const dueAt = new Date(fwdAt.getTime() + hours * 3600_000);
      const breached = dueAt.getTime() < now && (cv._status === "awaiting_dept_response" || cv._status === "forwarded") && chance(0.55);
      timers.push({ caseId: id, slaConfigId: slaRows.find((s) => s.priority === null)!.id, startedAt: fwdAt, dueAt, breached, breachedAt: breached ? dueAt : null });
      audits.push({ entityType: "case_communication", entityId: id, caseId: id, action: "dispatch.send", actorType: "human", actorUserId: signatory, createdAt: fwdAt });
      notifs.push({ caseId: id, recipientCitizenId: cv.citizenId, channel: "sms", subject: `Update on grievance ${cv.referenceNumber}`, body: "Your grievance has been forwarded to the concerned department.", status: "sent", sentAt: fwdAt, createdAt: fwdAt });
      if (breached) {
        actions.push({ caseId: id, actionType: "sla_breach", note: "SLA breached; reminder issued.", actorType: "system", createdAt: new Date(dueAt.getTime() + 3600_000) });
        actions.push({ caseId: id, actionType: "escalation", note: "Escalated to section officer.", actorType: "system", createdAt: new Date(dueAt.getTime() + 7200_000) });
        notifs.push({ caseId: id, recipientCitizenId: cv.citizenId, channel: "sms", subject: `Grievance ${cv.referenceNumber} — follow-up`, body: "A reminder has been issued to the department.", status: "sent", sentAt: new Date(dueAt.getTime() + 3600_000), createdAt: new Date(dueAt.getTime() + 3600_000) });
      }
    }

    // department responses
    const nodal = deptId ? nodalByDept.get(cv._cat.dept)! : null;
    if (["awaiting_dept_response", "action_received", "closed", "reopened"].includes(cv._status) && nodal) {
      const at = ts[4] ?? ts[ts.length - 1];
      responses.push({ caseId: id, departmentId: deptId, responseType: "interim", actionTaken: "Complaint received and forwarded to the field officer for verification.", submittedBy: nodal, submittedAt: at });
      if (["action_received", "closed", "reopened"].includes(cv._status)) {
        const fat = ts[5] ?? ts[ts.length - 1];
        responses.push({ caseId: id, departmentId: deptId, responseType: "final", actionTaken: "Necessary action completed; corrective measures taken and reported.", accepted: cv._status !== "reopened", acceptedBy: officers[0], submittedBy: nodal, submittedAt: fat });
        inferences.push({ caseId: id, type: "response_score", output: { overall: 0.6 + Math.random() * 0.35, recommendation: pick(["accept_close", "seek_more"]), addressesComplaint: true, issues: [] }, confidence: 0.6 + Math.random() * 0.35, modelVersion: "triage-mock-1", createdAt: fat });
        notifs.push({ caseId: id, recipientCitizenId: cv.citizenId, channel: "sms", subject: `Grievance ${cv.referenceNumber} — action received`, body: "The department has reported the action taken.", status: "sent", sentAt: fat, createdAt: fat });
      }
    }

    // closure / reopen artifacts
    if (cv._status === "closed" || cv._status === "reopened") {
      const cat = ts[6] ?? ts[ts.length - 1];
      comms.push({ caseId: id, type: "closure_communication", direction: "outbound", channel: "official_email", subject: `Closure of grievance ${cv.referenceNumber}`, body: "Your grievance has been closed. You may request a reopening if unsatisfied.", approvalState: "dispatched", createdBy: owner, approvedBy: owner, signedBy: signatory, dispatchedAt: cat, createdAt: cat });
      audits.push({ entityType: "grievance_case", entityId: id, caseId: id, action: "case.close", actorType: "human", actorUserId: owner, createdAt: cat });
      notifs.push({ caseId: id, recipientCitizenId: cv.citizenId, channel: "sms", subject: `Grievance ${cv.referenceNumber} — closed`, body: "Your grievance has been closed.", status: "sent", sentAt: cat, createdAt: cat });
      if (cv._status === "reopened") actions.push({ caseId: id, actionType: "reopen_request", note: "Citizen requested reopening; not satisfied with resolution.", actorType: "human", createdAt: ts[ts.length - 1] });
    }
  });

  // in-progress correspondence (drafts/pending/approved/signed) on registered/under_review cases
  const openForDraft = caseValues.map((cv, i) => ({ cv, id: inserted[i].id })).filter(({ cv }) => cv._status === "registered" || cv._status === "under_review");
  const draftStates = ["draft", "pending_approval", "approved", "signed"] as const;
  openForDraft.slice(0, 18).forEach(({ cv, id }, k) => {
    const st = draftStates[k % draftStates.length];
    const type = chance(0.5) ? "forwarding_letter" : "clarification_request";
    comms.push({
      caseId: id,
      type,
      direction: type === "clarification_request" ? "outbound" : "outbound",
      targetDepartmentId: type === "forwarding_letter" ? deptByCode.get(cv._cat.dept)! : null,
      subject: type === "forwarding_letter" ? `Forwarding of grievance ${cv.referenceNumber}` : `Clarification required for ${cv.referenceNumber}`,
      body: type === "forwarding_letter" ? "Draft forwarding letter pending approval." : "We require additional information to process your grievance.",
      approvalState: st,
      createdBy: officers[0],
      approvedBy: st === "approved" || st === "signed" ? officers[0] : null,
      signedBy: st === "signed" ? signatory : null,
      createdAt: daysAgo(rnd(20)),
    });
  });

  // groups from ungrouped registered/under_review cases sharing category
  const groupPool = caseValues.map((cv, i) => ({ cv, id: inserted[i].id })).filter(({ cv }) => cv._status === "under_review" || cv._status === "registered");
  const byCat = new Map<string, { id: string }[]>();
  for (const g of groupPool) {
    const arr = byCat.get(g.cv._cat.c) ?? [];
    arr.push({ id: g.id });
    byCat.set(g.cv._cat.c, arr);
  }
  let groupsMade = 0;
  for (const [cat, arr] of byCat) {
    if (arr.length < 3 || groupsMade >= 6) continue;
    const members = arr.slice(0, Math.min(5, arr.length));
    const [grp] = await db.insert(caseGroups).values({ title: `${cat} cluster — ${members.length} cases`, theme: `Repeated ${cat} complaints`, category: cat, createdBy: officers[0] }).returning({ id: caseGroups.id });
    await db.update(grievanceCases).set({ groupId: grp.id }).where(sql`id in (${sql.join(members.map((m) => sql`${m.id}`), sql`, `)})`);
    groupsMade++;
  }

  console.log("Inserting children…");
  await insertChunked(caseStatusHistory, histories);
  await insertChunked(auditEvents, audits);
  await insertChunked(aiInferences, inferences);
  await insertChunked(caseDocuments, docs);
  await insertChunked(caseAssignments, assigns);
  await insertChunked(caseSlaTimers, timers);
  await insertChunked(caseCommunications, comms);
  await insertChunked(caseResponses, responses);
  await insertChunked(notifications, notifs);
  await insertChunked(caseActions, actions);

  console.log("Done.");
  console.log(`  users ${userRows.length} · citizens ${citizenRows.length} · cases ${inserted.length} · groups ${groupsMade}`);
  console.log(`  history ${histories.length} · audits ${audits.length} · inferences ${inferences.length} · comms ${comms.length} · responses ${responses.length} · notifications ${notifs.length} · sla ${timers.length} · actions ${actions.length}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
