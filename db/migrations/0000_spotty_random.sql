CREATE TYPE "public"."actor_type" AS ENUM('machine', 'human', 'system');--> statement-breakpoint
CREATE TYPE "public"."ai_inference_type" AS ENUM('ocr_cleanup', 'summary', 'category_suggestion', 'department_suggestion', 'urgency_suggestion', 'duplicate_detection', 'missing_info', 'abuse_flag', 'draft_generation', 'response_summary');--> statement-breakpoint
CREATE TYPE "public"."approval_state" AS ENUM('draft', 'pending_approval', 'approved', 'signed', 'dispatched', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."case_status" AS ENUM('received', 'registered', 'under_review', 'forwarded', 'awaiting_dept_response', 'action_received', 'closed', 'reopened');--> statement-breakpoint
CREATE TYPE "public"."closure_reason" AS ENUM('final_action_accepted', 'office_disposal', 'duplicate_merged', 'out_of_jurisdiction', 'incomplete_expired');--> statement-breakpoint
CREATE TYPE "public"."communication_direction" AS ENUM('inbound', 'outbound', 'internal');--> statement-breakpoint
CREATE TYPE "public"."communication_type" AS ENUM('forwarding_letter', 'clarification_request', 'internal_note', 'escalation_memo', 'closure_communication', 'reminder_notice', 'common_covering_letter');--> statement-breakpoint
CREATE TYPE "public"."dispatch_channel" AS ENUM('official_email', 'dept_portal', 'api', 'eoffice', 'hard_copy');--> statement-breakpoint
CREATE TYPE "public"."document_kind" AS ENUM('original', 'ocr_text', 'attachment', 'signed_letter', 'response_document');--> statement-breakpoint
CREATE TYPE "public"."notification_channel" AS ENUM('email', 'sms', 'in_app');--> statement-breakpoint
CREATE TYPE "public"."notification_status" AS ENUM('queued', 'sent', 'delivered', 'failed');--> statement-breakpoint
CREATE TYPE "public"."priority" AS ENUM('low', 'normal', 'high', 'urgent');--> statement-breakpoint
CREATE TYPE "public"."response_type" AS ENUM('interim', 'final');--> statement-breakpoint
CREATE TYPE "public"."source_channel" AS ENUM('physical_letter', 'email', 'web_portal', 'mobile_app', 'assisted_entry', 'api_eoffice');--> statement-breakpoint
CREATE TYPE "public"."user_type" AS ENUM('internal', 'department', 'system');--> statement-breakpoint
CREATE TABLE "ai_inferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"type" "ai_inference_type" NOT NULL,
	"input_ref" text,
	"output" jsonb NOT NULL,
	"confidence" real,
	"model_version" varchar(120) NOT NULL,
	"human_override" jsonb,
	"overridden_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid,
	"entity_type" varchar(80) NOT NULL,
	"entity_id" uuid,
	"action" varchar(80) NOT NULL,
	"actor_type" "actor_type" NOT NULL,
	"actor_user_id" uuid,
	"before" jsonb,
	"after" jsonb,
	"ip" varchar(64),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"action_type" varchar(80) NOT NULL,
	"decision" varchar(120),
	"note" text,
	"actor_type" "actor_type" DEFAULT 'human' NOT NULL,
	"performed_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"assignee_user_id" uuid,
	"assignee_department_id" uuid,
	"role_context" varchar(80),
	"is_primary" boolean DEFAULT false NOT NULL,
	"assigned_by" uuid,
	"assigned_at" timestamp DEFAULT now() NOT NULL,
	"unassigned_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "case_communications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"type" "communication_type" NOT NULL,
	"direction" "communication_direction" NOT NULL,
	"channel" "dispatch_channel",
	"subject" varchar(300),
	"body" text,
	"template_id" uuid,
	"document_id" uuid,
	"approval_state" "approval_state" DEFAULT 'draft' NOT NULL,
	"created_by" uuid,
	"approved_by" uuid,
	"signed_by" uuid,
	"dispatched_at" timestamp,
	"delivery_ack" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"kind" "document_kind" NOT NULL,
	"storage_url" text NOT NULL,
	"mime_type" varchar(120),
	"original_filename" varchar(260),
	"ocr_text" text,
	"ocr_confidence" real,
	"language_detected" varchar(40),
	"version" integer DEFAULT 1 NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(240) NOT NULL,
	"theme" text,
	"category" varchar(120),
	"department_id" uuid,
	"common_letter_id" uuid,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"department_id" uuid,
	"response_type" "response_type" NOT NULL,
	"action_taken" text NOT NULL,
	"document_id" uuid,
	"submitted_by" uuid,
	"accepted" boolean,
	"accepted_by" uuid,
	"submitted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_sla_timers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"sla_config_id" uuid,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"paused_at" timestamp,
	"resumed_at" timestamp,
	"due_at" timestamp NOT NULL,
	"breached" boolean DEFAULT false NOT NULL,
	"breached_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "case_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"from_status" "case_status",
	"to_status" "case_status" NOT NULL,
	"actor_type" "actor_type" DEFAULT 'human' NOT NULL,
	"changed_by" uuid,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "citizens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(160),
	"mobile" varchar(20),
	"email" varchar(200),
	"postal_address" text,
	"district" varchar(120),
	"state" varchar(120),
	"vulnerability_flags" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"code" varchar(40) NOT NULL,
	"parent_id" uuid,
	"category_scope" jsonb DEFAULT '[]'::jsonb,
	"district" varchar(120),
	"contact_email" varchar(200),
	"portal_enabled" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "departments_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "escalation_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sla_config_id" uuid,
	"level" integer DEFAULT 1 NOT NULL,
	"threshold_hours" integer NOT NULL,
	"escalate_to_role_id" uuid,
	"escalate_to_user_id" uuid,
	"action" varchar(80),
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grievance_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference_number" varchar(40) NOT NULL,
	"citizen_id" uuid,
	"source_channel" "source_channel" NOT NULL,
	"intake_datetime" timestamp NOT NULL,
	"received_office" varchar(160),
	"title" varchar(300),
	"complaint_text" text,
	"language" varchar(40),
	"category" varchar(120),
	"subcategory" varchar(120),
	"department_id" uuid,
	"district" varchar(120),
	"priority" "priority" DEFAULT 'normal' NOT NULL,
	"urgency_flag" boolean DEFAULT false NOT NULL,
	"duplicate_parent_id" uuid,
	"group_id" uuid,
	"current_status" "case_status" DEFAULT 'received' NOT NULL,
	"current_owner_id" uuid,
	"current_department_id" uuid,
	"closure_reason" "closure_reason",
	"closure_note" text,
	"closed_by" uuid,
	"closed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "grievance_cases_reference_number_unique" UNIQUE("reference_number")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid,
	"recipient_citizen_id" uuid,
	"recipient_user_id" uuid,
	"channel" "notification_channel" NOT NULL,
	"template_id" uuid,
	"subject" varchar(300),
	"body" text,
	"status" "notification_status" DEFAULT 'queued' NOT NULL,
	"sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(80) NOT NULL,
	"description" text,
	"permissions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "roles_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "sla_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"department_id" uuid,
	"priority" "priority",
	"duration_hours" integer NOT NULL,
	"pause_rules" jsonb,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(160) NOT NULL,
	"type" "communication_type" NOT NULL,
	"subject_template" text,
	"body_template" text NOT NULL,
	"variables" jsonb DEFAULT '[]'::jsonb,
	"version" integer DEFAULT 1 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(160) NOT NULL,
	"email" varchar(200) NOT NULL,
	"phone" varchar(20),
	"password_hash" text NOT NULL,
	"user_type" "user_type" DEFAULT 'internal' NOT NULL,
	"role_id" uuid,
	"department_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "ai_inferences" ADD CONSTRAINT "ai_inferences_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_inferences" ADD CONSTRAINT "ai_inferences_overridden_by_users_id_fk" FOREIGN KEY ("overridden_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_actions" ADD CONSTRAINT "case_actions_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_actions" ADD CONSTRAINT "case_actions_performed_by_users_id_fk" FOREIGN KEY ("performed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_assignments" ADD CONSTRAINT "case_assignments_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_assignments" ADD CONSTRAINT "case_assignments_assignee_user_id_users_id_fk" FOREIGN KEY ("assignee_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_assignments" ADD CONSTRAINT "case_assignments_assignee_department_id_departments_id_fk" FOREIGN KEY ("assignee_department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_assignments" ADD CONSTRAINT "case_assignments_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_communications" ADD CONSTRAINT "case_communications_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_communications" ADD CONSTRAINT "case_communications_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_communications" ADD CONSTRAINT "case_communications_document_id_case_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."case_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_communications" ADD CONSTRAINT "case_communications_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_communications" ADD CONSTRAINT "case_communications_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_communications" ADD CONSTRAINT "case_communications_signed_by_users_id_fk" FOREIGN KEY ("signed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_documents" ADD CONSTRAINT "case_documents_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_documents" ADD CONSTRAINT "case_documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_groups" ADD CONSTRAINT "case_groups_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_groups" ADD CONSTRAINT "case_groups_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_responses" ADD CONSTRAINT "case_responses_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_responses" ADD CONSTRAINT "case_responses_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_responses" ADD CONSTRAINT "case_responses_document_id_case_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."case_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_responses" ADD CONSTRAINT "case_responses_submitted_by_users_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_responses" ADD CONSTRAINT "case_responses_accepted_by_users_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_sla_timers" ADD CONSTRAINT "case_sla_timers_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_sla_timers" ADD CONSTRAINT "case_sla_timers_sla_config_id_sla_configs_id_fk" FOREIGN KEY ("sla_config_id") REFERENCES "public"."sla_configs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_status_history" ADD CONSTRAINT "case_status_history_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_status_history" ADD CONSTRAINT "case_status_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_parent_id_departments_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "escalation_rules" ADD CONSTRAINT "escalation_rules_sla_config_id_sla_configs_id_fk" FOREIGN KEY ("sla_config_id") REFERENCES "public"."sla_configs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "escalation_rules" ADD CONSTRAINT "escalation_rules_escalate_to_role_id_roles_id_fk" FOREIGN KEY ("escalate_to_role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "escalation_rules" ADD CONSTRAINT "escalation_rules_escalate_to_user_id_users_id_fk" FOREIGN KEY ("escalate_to_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grievance_cases" ADD CONSTRAINT "grievance_cases_citizen_id_citizens_id_fk" FOREIGN KEY ("citizen_id") REFERENCES "public"."citizens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grievance_cases" ADD CONSTRAINT "grievance_cases_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grievance_cases" ADD CONSTRAINT "grievance_cases_duplicate_parent_id_grievance_cases_id_fk" FOREIGN KEY ("duplicate_parent_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grievance_cases" ADD CONSTRAINT "grievance_cases_group_id_case_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."case_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grievance_cases" ADD CONSTRAINT "grievance_cases_current_owner_id_users_id_fk" FOREIGN KEY ("current_owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grievance_cases" ADD CONSTRAINT "grievance_cases_current_department_id_departments_id_fk" FOREIGN KEY ("current_department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grievance_cases" ADD CONSTRAINT "grievance_cases_closed_by_users_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_case_id_grievance_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."grievance_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_citizen_id_citizens_id_fk" FOREIGN KEY ("recipient_citizen_id") REFERENCES "public"."citizens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sla_configs" ADD CONSTRAINT "sla_configs_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_case_idx" ON "ai_inferences" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "audit_case_idx" ON "audit_events" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_events" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "actions_case_idx" ON "case_actions" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "assign_case_idx" ON "case_assignments" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "comms_case_idx" ON "case_communications" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "docs_case_idx" ON "case_documents" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "responses_case_idx" ON "case_responses" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "sla_timers_case_idx" ON "case_sla_timers" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "sla_timers_due_idx" ON "case_sla_timers" USING btree ("due_at");--> statement-breakpoint
CREATE INDEX "status_hist_case_idx" ON "case_status_history" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "citizens_mobile_idx" ON "citizens" USING btree ("mobile");--> statement-breakpoint
CREATE INDEX "dept_district_idx" ON "departments" USING btree ("district");--> statement-breakpoint
CREATE INDEX "cases_status_idx" ON "grievance_cases" USING btree ("current_status");--> statement-breakpoint
CREATE INDEX "cases_owner_idx" ON "grievance_cases" USING btree ("current_owner_id");--> statement-breakpoint
CREATE INDEX "cases_current_dept_idx" ON "grievance_cases" USING btree ("current_department_id");--> statement-breakpoint
CREATE INDEX "cases_group_idx" ON "grievance_cases" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "cases_citizen_idx" ON "grievance_cases" USING btree ("citizen_id");--> statement-breakpoint
CREATE INDEX "users_dept_idx" ON "users" USING btree ("department_id");