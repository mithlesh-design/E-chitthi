import { notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { getCommunication } from "@/lib/queries";
import { can, PERMISSIONS, type Role } from "@/lib/rbac";
import { ApprovalActions } from "@/components/approval-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const STEPS = ["draft", "pending_approval", "approved", "signed", "dispatched"] as const;
const STEP_LABEL: Record<string, string> = {
  draft: "Draft",
  pending_approval: "Pending approval",
  approved: "Approved",
  signed: "Signed",
  dispatched: "Dispatched",
};

export default async function CommunicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getCommunication(id);
  if (!result) notFound();
  const { comm, referenceNumber } = result;

  const session = await auth();
  const role = session?.user?.role as Role | undefined;
  const perms = {
    create: can(role, PERMISSIONS.DRAFT_CREATE),
    approve: can(role, PERMISSIONS.DRAFT_APPROVE),
    sign: can(role, PERMISSIONS.DISPATCH_SIGN),
  };

  const currentIdx = STEPS.indexOf(comm.approvalState as (typeof STEPS)[number]);
  const rejected = comm.approvalState === "rejected";

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold capitalize">{comm.type.replace(/_/g, " ")}</h1>
          <p className="text-sm text-muted-foreground">
            Case{" "}
            <Link
              href={`/office/cases/${comm.caseId}`}
              className="font-mono tabular-nums text-primary hover:underline"
            >
              {referenceNumber}
            </Link>
          </p>
        </div>
      </div>

      {/* Approval stepper */}
      <div className="flex flex-wrap items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                rejected
                  ? "border-border text-muted-foreground"
                  : i <= currentIdx
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground"
              )}
            >
              {STEP_LABEL[s]}
            </span>
            {i < STEPS.length - 1 && <span className="text-muted-foreground">→</span>}
          </div>
        ))}
        {rejected && (
          <span className="rounded-full border border-destructive px-2.5 py-0.5 text-xs font-medium text-destructive">
            Rejected
          </span>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{comm.subject}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <pre className="whitespace-pre-wrap rounded-md bg-muted p-4 text-sm leading-relaxed">
            {comm.body}
          </pre>
          {comm.dispatchedAt && (
            <p className="text-xs text-muted-foreground">
              Dispatched {new Date(comm.dispatchedAt).toLocaleString()} via{" "}
              {comm.channel?.replace(/_/g, " ")}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Approval &amp; dispatch</CardTitle>
        </CardHeader>
        <CardContent>
          <ApprovalActions id={comm.id} state={comm.approvalState} perms={perms} />
          <p className="mt-3 text-xs text-muted-foreground">
            Draft → approval → digital signature → dispatch. No signed communication leaves without
            human approval at each gate.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
