import { PERMISSIONS, type Permission } from "./rbac";

export type NavItem = {
  label: string;
  href: string;
  icon: string; // lucide icon name
  requires?: Permission;
};

export const OFFICE_NAV: NavItem[] = [
  { label: "Dashboard", href: "/office", icon: "LayoutDashboard" },
  { label: "Intake", href: "/office/intake", icon: "Inbox", requires: PERMISSIONS.INTAKE_CREATE },
  { label: "Registration", href: "/office/registration", icon: "FileCheck2", requires: PERMISSIONS.EXTRACTION_VERIFY },
  { label: "Case queue", href: "/office/cases", icon: "Layers", requires: PERMISSIONS.CASE_VIEW },
  { label: "Search", href: "/office/search", icon: "Search", requires: PERMISSIONS.CASE_VIEW },
  { label: "Clusters", href: "/office/clusters", icon: "Boxes", requires: PERMISSIONS.CASE_TRIAGE },
  { label: "Correspondence", href: "/office/correspondence", icon: "Mail", requires: PERMISSIONS.DRAFT_CREATE },
  { label: "Dispatch", href: "/office/dispatch", icon: "Send", requires: PERMISSIONS.DISPATCH_SIGN },
  { label: "Tracking", href: "/office/tracking", icon: "Radar", requires: PERMISSIONS.CASE_VIEW },
  { label: "Analytics", href: "/office/analytics", icon: "BarChart3", requires: PERMISSIONS.ANALYTICS_VIEW },
  { label: "Admin", href: "/admin", icon: "Settings", requires: PERMISSIONS.ADMIN_CONFIG },
];

export const DEPT_NAV: NavItem[] = [
  { label: "Assigned cases", href: "/dept", icon: "Inbox" },
  { label: "Responses", href: "/dept/responses", icon: "FileUp", requires: PERMISSIONS.DEPT_RESPOND },
];
