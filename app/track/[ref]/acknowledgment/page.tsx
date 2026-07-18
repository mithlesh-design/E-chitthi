import { notFound } from "next/navigation";
import { getPublicCase } from "@/lib/citizen";

export default async function Acknowledgment({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const found = await getPublicCase(decodeURIComponent(ref));
  if (!found) notFound();

  return (
    <main className="mx-auto max-w-2xl px-8 py-12">
      <div className="border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            ई
          </span>
          <span className="font-semibold">E-Chitthi — Public Grievance Cell</span>
        </div>
      </div>

      <h1 className="mt-8 text-xl font-semibold">Acknowledgment of Grievance</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This acknowledges receipt of your grievance. Please retain this for your records.
      </p>

      <dl className="mt-6 grid grid-cols-[160px_1fr] gap-y-3 text-sm">
        <dt className="text-muted-foreground">Grievance ID</dt>
        <dd className="font-mono font-medium tabular-nums">{found.referenceNumber}</dd>
        <dt className="text-muted-foreground">Subject</dt>
        <dd>{found.subject ?? "—"}</dd>
        <dt className="text-muted-foreground">District</dt>
        <dd>{found.district ?? "—"}</dd>
        <dt className="text-muted-foreground">Current status</dt>
        <dd>{found.currentMilestone}</dd>
      </dl>

      <p className="mt-8 text-xs text-muted-foreground">
        Track your grievance anytime at the citizen portal using your grievance ID.
      </p>
    </main>
  );
}
