/* Role-based access control for E-Chitthi.
   Roles map to the users described in the build plan. Permissions are coarse
   capabilities checked in server actions and route guards. Human approval gates
   (routing, signing, closure, escalation) are enforced by requiring the
   matching permission — AI can never hold these. */

export const ROLES = {
  CITIZEN_SUPPORT: "citizen_support_operator",
  INWARD_CLERK: "inward_clerk",
  GRIEVANCE_ASSISTANT: "grievance_assistant",
  GRIEVANCE_OFFICER: "public_grievance_officer",
  SECTION_OFFICER: "section_officer",
  SIGNATORY: "signatory",
  OFFICE_ADMIN: "office_admin",
  LEADERSHIP: "leadership",
  DEPT_NODAL: "dept_nodal_officer",
  DEPT_HANDLER: "dept_case_handler",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSIONS = {
  INTAKE_CREATE: "intake:create",
  DOCUMENT_UPLOAD: "document:upload",
  EXTRACTION_VERIFY: "extraction:verify",
  CASE_VIEW: "case:view",
  CASE_TRIAGE: "case:triage",
  ROUTE_APPROVE: "route:approve", // human approval gate
  DRAFT_CREATE: "draft:create",
  DRAFT_APPROVE: "draft:approve", // human approval gate
  DISPATCH_SIGN: "dispatch:sign", // signature gate — signatory only
  CASE_CLOSE: "case:close", // closure gate
  CASE_ESCALATE: "case:escalate", // escalation gate
  DEPT_RESPOND: "dept:respond",
  DEPT_ACCEPT: "dept:accept",
  ADMIN_CONFIG: "admin:config",
  ANALYTICS_VIEW: "analytics:view",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const P = PERMISSIONS;

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [ROLES.CITIZEN_SUPPORT]: [P.INTAKE_CREATE, P.CASE_VIEW],
  [ROLES.INWARD_CLERK]: [P.INTAKE_CREATE, P.DOCUMENT_UPLOAD, P.EXTRACTION_VERIFY, P.CASE_VIEW],
  [ROLES.GRIEVANCE_ASSISTANT]: [P.CASE_VIEW, P.CASE_TRIAGE, P.DRAFT_CREATE, P.EXTRACTION_VERIFY],
  [ROLES.GRIEVANCE_OFFICER]: [
    P.CASE_VIEW,
    P.CASE_TRIAGE,
    P.ROUTE_APPROVE,
    P.DRAFT_CREATE,
    P.DRAFT_APPROVE,
    P.CASE_CLOSE,
    P.CASE_ESCALATE,
    P.ANALYTICS_VIEW,
  ],
  [ROLES.SECTION_OFFICER]: [P.CASE_VIEW, P.DRAFT_CREATE, P.DRAFT_APPROVE],
  [ROLES.SIGNATORY]: [P.CASE_VIEW, P.DISPATCH_SIGN],
  [ROLES.OFFICE_ADMIN]: [P.ADMIN_CONFIG, P.CASE_VIEW, P.ANALYTICS_VIEW],
  [ROLES.LEADERSHIP]: [P.CASE_VIEW, P.ANALYTICS_VIEW],
  [ROLES.DEPT_NODAL]: [P.CASE_VIEW, P.DEPT_ACCEPT, P.DEPT_RESPOND],
  [ROLES.DEPT_HANDLER]: [P.CASE_VIEW, P.DEPT_RESPOND],
};

export function can(role: Role | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/* which route group a role belongs to */
export function homeAreaForRole(role: Role): "office" | "dept" | "citizen" {
  if (role === ROLES.DEPT_NODAL || role === ROLES.DEPT_HANDLER) return "dept";
  return "office";
}
