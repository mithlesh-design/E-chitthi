import Link from "next/link";
import { getPublicCase } from "@/lib/citizen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Printer } from "lucide-react";

export default async function SubmitSuccess({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const found = ref ? await getPublicCase(ref) : null;

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2 text-success">
            <CheckCircle2 className="size-6" />
            <span className="font-semibold">Grievance submitted</span>
          </div>
          <CardTitle>Acknowledgment</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Your grievance has been received and registered for processing. Please keep your
            grievance ID to track the status.
          </p>
          <div className="rounded-md border border-border bg-muted p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Grievance ID</div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums">{ref ?? "—"}</div>
            {found?.subject && (
              <div className="mt-2 text-sm">
                <span className="text-muted-foreground">Subject: </span>
                {found.subject}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={`/track?ref=${encodeURIComponent(ref ?? "")}`}>
              <Button>Track status</Button>
            </Link>
            <Link href={`/track/${encodeURIComponent(ref ?? "")}/acknowledgment`}>
              <Button variant="outline">
                <Printer /> Download acknowledgment
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
