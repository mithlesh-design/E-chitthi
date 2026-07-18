import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DeptDashboard() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Assigned cases</h1>
        <p className="text-sm text-muted-foreground">
          Forwarded grievances awaiting your department&apos;s action.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Inbox</CardTitle>
        </CardHeader>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No forwarded cases yet. The department tracking layer ships in Milestone 5.
        </CardContent>
      </Card>
    </div>
  );
}
