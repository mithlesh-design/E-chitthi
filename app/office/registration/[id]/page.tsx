import { notFound } from "next/navigation";
import Link from "next/link";
import { getCaseDetail } from "@/lib/queries";
import { LOW_CONFIDENCE_THRESHOLD } from "@/lib/ocr";
import { RegistrationForm } from "@/components/registration-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText } from "lucide-react";

export default async function RegistrationDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getCaseDetail(id);
  if (!detail) notFound();

  const { case: c, documents, latestExtraction } = detail;
  const original = documents.find((d) => d.kind === "original");
  const confidence = original?.ocrConfidence ?? latestExtraction?.confidence ?? null;
  const lowConfidence = confidence !== null && confidence < LOW_CONFIDENCE_THRESHOLD;

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/office/registration">
            <Button variant="ghost" size="icon" aria-label="Back">
              <ArrowLeft />
            </Button>
          </Link>
          <div>
            <h1 className="font-mono text-lg font-semibold tabular-nums">{c.referenceNumber}</h1>
            <p className="text-sm text-muted-foreground">
              {c.sourceChannel.replace(/_/g, " ")} · intake{" "}
              {new Date(c.intakeDatetime).toLocaleString()}
            </p>
          </div>
        </div>
        <StatusBadge status={c.currentStatus} />
      </div>

      {/* Document viewer beside extracted summary — rapid validation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="size-4" /> Source document
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {original ? (
              <>
                {original.mimeType?.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={original.storageUrl}
                    alt="Scanned complaint"
                    className="max-h-96 w-full rounded-md border border-border object-contain"
                  />
                ) : (
                  <a
                    href={original.storageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-primary underline"
                  >
                    Open {original.originalFilename ?? "document"}
                  </a>
                )}
                <div>
                  <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    OCR text{confidence !== null && ` · ${Math.round(confidence * 100)}% confidence`}
                  </div>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
                    {original.ocrText ?? "No OCR text."}
                  </pre>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No scanned document — this was a digital-native complaint.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Verify & register</CardTitle>
          </CardHeader>
          <CardContent>
            <RegistrationForm
              data={{
                id: c.id,
                title: c.title,
                complaintText: c.complaintText,
                language: c.language,
                category: c.category,
                subcategory: c.subcategory,
                district: c.district,
                priority: c.priority,
                urgencyFlag: c.urgencyFlag,
              }}
              lowConfidence={lowConfidence}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
