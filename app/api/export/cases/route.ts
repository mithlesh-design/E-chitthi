import { auth } from "@/auth";
import { can, PERMISSIONS, type Role } from "@/lib/rbac";
import { getAllCasesForExport } from "@/lib/analytics";

function csvEscape(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  const session = await auth();
  const role = session?.user?.role as Role | undefined;
  if (!can(role, PERMISSIONS.ANALYTICS_VIEW)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const rows = await getAllCasesForExport();
  const header = ["reference", "status", "category", "priority", "district", "source", "intake"];
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [r.referenceNumber, r.status, r.category, r.priority, r.district, r.source, r.intake?.toISOString()]
        .map(csvEscape)
        .join(",")
    ),
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="grievance-cases.csv"',
    },
  });
}
