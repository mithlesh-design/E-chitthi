import {
  pgTable,
  pgEnum,
  uuid,
  text,
  varchar,
  boolean,
  integer,
  timestamp,
  jsonb,
  real,
  index,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

/* ------------------------------------------------------------------ enums */

export const userTypeEnum = pgEnum("user_type", ["internal", "department", "system"]);

export const sourceChannelEnum = pgEnum("source_channel", [
  "physical_letter",
  "email",
  "web_portal",
  "mobile_app",
  "assisted_entry",
  "api_eoffice",
]);

export const caseStatusEnum = pgEnum("case_status", [
  "received",
  "registered",
  "under_review",
  "forwarded",
  "awaiting_dept_response",
  "action_received",
  "closed",
  "reopened",
]);

export const priorityEnum = pgEnum("priority", ["low", "normal", "high", "urgent"]);

export const closureReasonEnum = pgEnum("closure_reason", [
  "final_action_accepted",
  "office_disposal",
  "duplicate_merged",
  "out_of_jurisdiction",
  "incomplete_expired",
]);

export const documentKindEnum = pgEnum("document_kind", [
  "original",
  "ocr_text",
  "attachment",
  "signed_letter",
  "response_document",
]);

export const communicationTypeEnum = pgEnum("communication_type", [
  "forwarding_letter",
  "clarification_request",
  "internal_note",
  "escalation_memo",
  "closure_communication",
  "reminder_notice",
  "common_covering_letter",
]);

export const communicationDirectionEnum = pgEnum("communication_direction", [
  "inbound",
  "outbound",
  "internal",
]);

export const dispatchChannelEnum = pgEnum("dispatch_channel", [
  "official_email",
  "dept_portal",
  "api",
  "eoffice",
  "hard_copy",
]);

export const approvalStateEnum = pgEnum("approval_state", [
  "draft",
  "pending_approval",
  "approved",
  "signed",
  "dispatched",
  "rejected",
]);

export const actorTypeEnum = pgEnum("actor_type", ["machine", "human", "system"]);

export const responseTypeEnum = pgEnum("response_type", ["interim", "final"]);

export const aiInferenceTypeEnum = pgEnum("ai_inference_type", [
  "ocr_cleanup",
  "summary",
  "category_suggestion",
  "department_suggestion",
  "urgency_suggestion",
  "duplicate_detection",
  "missing_info",
  "abuse_flag",
  "draft_generation",
  "response_summary",
  "response_score",
  "translation",
  "transcription",
]);

export const notificationChannelEnum = pgEnum("notification_channel", ["email", "sms", "in_app"]);
export const notificationStatusEnum = pgEnum("notification_status", [
  "queued",
  "sent",
  "delivered",
  "failed",
]);

/* --------------------------------------------------------------- identity */

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 80 }).notNull().unique(),
  description: text("description"),
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 200 }).notNull(),
    code: varchar("code", { length: 40 }).notNull().unique(),
    parentId: uuid("parent_id").references((): AnyPgColumn => departments.id),
    categoryScope: jsonb("category_scope").$type<string[]>().default([]),
    district: varchar("district", { length: 120 }),
    contactEmail: varchar("contact_email", { length: 200 }),
    portalEnabled: boolean("portal_enabled").notNull().default(false),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ districtIdx: index("dept_district_idx").on(t.district) })
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 160 }).notNull(),
    email: varchar("email", { length: 200 }).notNull().unique(),
    phone: varchar("phone", { length: 20 }),
    passwordHash: text("password_hash").notNull(),
    userType: userTypeEnum("user_type").notNull().default("internal"),
    roleId: uuid("role_id").references(() => roles.id),
    departmentId: uuid("department_id").references(() => departments.id),
    active: boolean("active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ deptIdx: index("users_dept_idx").on(t.departmentId) })
);

export const citizens = pgTable(
  "citizens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 160 }),
    mobile: varchar("mobile", { length: 20 }),
    email: varchar("email", { length: 200 }),
    postalAddress: text("postal_address"),
    district: varchar("district", { length: 120 }),
    state: varchar("state", { length: 120 }),
    vulnerabilityFlags: jsonb("vulnerability_flags").$type<string[]>().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ mobileIdx: index("citizens_mobile_idx").on(t.mobile) })
);

/* ------------------------------------------------------------------- core */

export const caseGroups = pgTable("case_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 240 }).notNull(),
  theme: text("theme"),
  category: varchar("category", { length: 120 }),
  departmentId: uuid("department_id").references(() => departments.id),
  commonLetterId: uuid("common_letter_id"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const grievanceCases = pgTable(
  "grievance_cases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referenceNumber: varchar("reference_number", { length: 40 }).notNull().unique(),
    citizenId: uuid("citizen_id").references(() => citizens.id),
    sourceChannel: sourceChannelEnum("source_channel").notNull(),
    intakeDatetime: timestamp("intake_datetime", { withTimezone: true }).notNull(),
    receivedOffice: varchar("received_office", { length: 160 }),
    title: varchar("title", { length: 300 }),
    complaintText: text("complaint_text"),
    language: varchar("language", { length: 40 }),
    category: varchar("category", { length: 120 }),
    subcategory: varchar("subcategory", { length: 120 }),
    departmentId: uuid("department_id").references(() => departments.id),
    district: varchar("district", { length: 120 }),
    priority: priorityEnum("priority").notNull().default("normal"),
    urgencyFlag: boolean("urgency_flag").notNull().default(false),
    duplicateParentId: uuid("duplicate_parent_id").references((): AnyPgColumn => grievanceCases.id),
    groupId: uuid("group_id").references(() => caseGroups.id),
    currentStatus: caseStatusEnum("current_status").notNull().default("received"),
    currentOwnerId: uuid("current_owner_id").references(() => users.id),
    currentDepartmentId: uuid("current_department_id").references(() => departments.id),
    closureReason: closureReasonEnum("closure_reason"),
    closureNote: text("closure_note"),
    closedBy: uuid("closed_by").references(() => users.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    statusIdx: index("cases_status_idx").on(t.currentStatus),
    ownerIdx: index("cases_owner_idx").on(t.currentOwnerId),
    deptIdx: index("cases_current_dept_idx").on(t.currentDepartmentId),
    groupIdx: index("cases_group_idx").on(t.groupId),
    citizenIdx: index("cases_citizen_idx").on(t.citizenId),
  })
);

export const caseDocuments = pgTable(
  "case_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    kind: documentKindEnum("kind").notNull(),
    storageUrl: text("storage_url").notNull(),
    mimeType: varchar("mime_type", { length: 120 }),
    originalFilename: varchar("original_filename", { length: 260 }),
    ocrText: text("ocr_text"),
    ocrConfidence: real("ocr_confidence"),
    languageDetected: varchar("language_detected", { length: 40 }),
    version: integer("version").notNull().default(1),
    uploadedBy: uuid("uploaded_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ caseIdx: index("docs_case_idx").on(t.caseId) })
);

export const templates = pgTable("templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 160 }).notNull(),
  type: communicationTypeEnum("type").notNull(),
  subjectTemplate: text("subject_template"),
  bodyTemplate: text("body_template").notNull(),
  variables: jsonb("variables").$type<string[]>().default([]),
  version: integer("version").notNull().default(1),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const caseCommunications = pgTable(
  "case_communications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    type: communicationTypeEnum("type").notNull(),
    direction: communicationDirectionEnum("direction").notNull(),
    channel: dispatchChannelEnum("channel"),
    targetDepartmentId: uuid("target_department_id").references(() => departments.id),
    subject: varchar("subject", { length: 300 }),
    body: text("body"),
    templateId: uuid("template_id").references(() => templates.id),
    documentId: uuid("document_id").references(() => caseDocuments.id),
    approvalState: approvalStateEnum("approval_state").notNull().default("draft"),
    createdBy: uuid("created_by").references(() => users.id),
    approvedBy: uuid("approved_by").references(() => users.id),
    signedBy: uuid("signed_by").references(() => users.id),
    dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
    deliveryAck: jsonb("delivery_ack").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ caseIdx: index("comms_case_idx").on(t.caseId) })
);

export const caseStatusHistory = pgTable(
  "case_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    fromStatus: caseStatusEnum("from_status"),
    toStatus: caseStatusEnum("to_status").notNull(),
    actorType: actorTypeEnum("actor_type").notNull().default("human"),
    changedBy: uuid("changed_by").references(() => users.id),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ caseIdx: index("status_hist_case_idx").on(t.caseId) })
);

export const caseAssignments = pgTable(
  "case_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    assigneeUserId: uuid("assignee_user_id").references(() => users.id),
    assigneeDepartmentId: uuid("assignee_department_id").references(() => departments.id),
    roleContext: varchar("role_context", { length: 80 }),
    isPrimary: boolean("is_primary").notNull().default(false),
    assignedBy: uuid("assigned_by").references(() => users.id),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    unassignedAt: timestamp("unassigned_at", { withTimezone: true }),
  },
  (t) => ({ caseIdx: index("assign_case_idx").on(t.caseId) })
);

export const caseActions = pgTable(
  "case_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    actionType: varchar("action_type", { length: 80 }).notNull(),
    decision: varchar("decision", { length: 120 }),
    note: text("note"),
    actorType: actorTypeEnum("actor_type").notNull().default("human"),
    performedBy: uuid("performed_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ caseIdx: index("actions_case_idx").on(t.caseId) })
);

export const caseResponses = pgTable(
  "case_responses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    departmentId: uuid("department_id").references(() => departments.id),
    responseType: responseTypeEnum("response_type").notNull(),
    actionTaken: text("action_taken").notNull(),
    documentId: uuid("document_id").references(() => caseDocuments.id),
    submittedBy: uuid("submitted_by").references(() => users.id),
    accepted: boolean("accepted"),
    acceptedBy: uuid("accepted_by").references(() => users.id),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ caseIdx: index("responses_case_idx").on(t.caseId) })
);

/* -------------------------------------------------------------- sla / esc */

export const slaConfigs = pgTable("sla_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  departmentId: uuid("department_id").references(() => departments.id),
  priority: priorityEnum("priority"),
  durationHours: integer("duration_hours").notNull(),
  pauseRules: jsonb("pause_rules").$type<Record<string, unknown>>(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const escalationRules = pgTable("escalation_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  slaConfigId: uuid("sla_config_id").references(() => slaConfigs.id),
  level: integer("level").notNull().default(1),
  thresholdHours: integer("threshold_hours").notNull(),
  escalateToRoleId: uuid("escalate_to_role_id").references(() => roles.id),
  escalateToUserId: uuid("escalate_to_user_id").references(() => users.id),
  action: varchar("action", { length: 80 }),
  active: boolean("active").notNull().default(true),
});

export const caseSlaTimers = pgTable(
  "case_sla_timers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    slaConfigId: uuid("sla_config_id").references(() => slaConfigs.id),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    resumedAt: timestamp("resumed_at", { withTimezone: true }),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    breached: boolean("breached").notNull().default(false),
    breachedAt: timestamp("breached_at", { withTimezone: true }),
  },
  (t) => ({
    caseIdx: index("sla_timers_case_idx").on(t.caseId),
    dueIdx: index("sla_timers_due_idx").on(t.dueAt),
  })
);

/* ------------------------------------------------------ comms / audit / ai */

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  caseId: uuid("case_id").references(() => grievanceCases.id),
  recipientCitizenId: uuid("recipient_citizen_id").references(() => citizens.id),
  recipientUserId: uuid("recipient_user_id").references(() => users.id),
  channel: notificationChannelEnum("channel").notNull(),
  templateId: uuid("template_id").references(() => templates.id),
  subject: varchar("subject", { length: 300 }),
  body: text("body"),
  status: notificationStatusEnum("status").notNull().default("queued"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Immutable. Application layer must never UPDATE or DELETE rows here.
export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id").references(() => grievanceCases.id),
    entityType: varchar("entity_type", { length: 80 }).notNull(),
    entityId: uuid("entity_id"),
    action: varchar("action", { length: 80 }).notNull(),
    actorType: actorTypeEnum("actor_type").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    before: jsonb("before").$type<Record<string, unknown>>(),
    after: jsonb("after").$type<Record<string, unknown>>(),
    ip: varchar("ip", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    caseIdx: index("audit_case_idx").on(t.caseId),
    entityIdx: index("audit_entity_idx").on(t.entityType, t.entityId),
  })
);

export const aiInferences = pgTable(
  "ai_inferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => grievanceCases.id),
    type: aiInferenceTypeEnum("type").notNull(),
    inputRef: text("input_ref"),
    output: jsonb("output").$type<Record<string, unknown>>().notNull(),
    confidence: real("confidence"),
    modelVersion: varchar("model_version", { length: 120 }).notNull(),
    humanOverride: jsonb("human_override").$type<Record<string, unknown>>(),
    overriddenBy: uuid("overridden_by").references(() => users.id),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ caseIdx: index("ai_case_idx").on(t.caseId) })
);

/* -------------------------------------------------------------- relations */

export const grievanceCasesRelations = relations(grievanceCases, ({ one, many }) => ({
  citizen: one(citizens, { fields: [grievanceCases.citizenId], references: [citizens.id] }),
  department: one(departments, {
    fields: [grievanceCases.currentDepartmentId],
    references: [departments.id],
  }),
  owner: one(users, { fields: [grievanceCases.currentOwnerId], references: [users.id] }),
  group: one(caseGroups, { fields: [grievanceCases.groupId], references: [caseGroups.id] }),
  documents: many(caseDocuments),
  communications: many(caseCommunications),
  statusHistory: many(caseStatusHistory),
  assignments: many(caseAssignments),
  actions: many(caseActions),
  responses: many(caseResponses),
  inferences: many(aiInferences),
}));

export const usersRelations = relations(users, ({ one }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
  department: one(departments, { fields: [users.departmentId], references: [departments.id] }),
}));
