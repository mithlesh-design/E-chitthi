import { notFound } from "next/navigation";
import { getCaseDetail, getActiveDepartments } from "@/lib/queries";
import { DraftComposer } from "@/components/draft-composer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewCorrespondence({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, departments] = await Promise.all([getCaseDetail(id), getActiveDepartments()]);
  if (!detail) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">New correspondence</h1>
        <p className="text-sm text-muted-foreground">
          Case <span className="font-mono tabular-nums">{detail.case.referenceNumber}</span> — draft
          a letter from an approved template.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Compose</CardTitle>
        </CardHeader>
        <CardContent>
          <DraftComposer caseId={id} departments={departments} />
        </CardContent>
      </Card>
    </div>
  );
}
