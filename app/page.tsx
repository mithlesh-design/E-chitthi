import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileSearch, LogIn } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-dvh">
      <header className="flex h-14 items-center justify-between border-b border-border px-6">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            ई
          </span>
          <span className="font-semibold">E-Chitthi</span>
        </div>
        <Link href="/login">
          <Button variant="outline" size="sm">
            <LogIn /> Staff sign in
          </Button>
        </Link>
      </header>

      <section className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 py-24 text-center">
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          AI-assisted · Human-controlled · Fully auditable
        </span>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Public Grievance Management Platform
        </h1>
        <p className="max-w-xl text-muted-foreground">
          Faster intake, correct routing, traceable actions, and reliable follow-up after a
          complaint is forwarded — with citizen status visibility at every step.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/submit">
            <Button size="lg">Submit a grievance</Button>
          </Link>
          <Link href="/track">
            <Button size="lg" variant="outline">
              <FileSearch /> Track your grievance
            </Button>
          </Link>
        </div>
      </section>
    </main>
  );
}
