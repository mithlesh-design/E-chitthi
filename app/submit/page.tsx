"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitGrievance, type SubmitState } from "@/app/actions/citizen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, Field } from "@/components/ui/input";

const initial: SubmitState = { error: null };

export default function SubmitPage() {
  const [state, formAction, pending] = useActionState(submitGrievance, initial);

  return (
    <main className="min-h-dvh">
      <header className="flex h-14 items-center justify-between border-b border-border px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            ई
          </span>
          <span className="font-semibold">E-Chitthi</span>
        </Link>
        <Link href="/track">
          <Button variant="outline" size="sm">
            Track a grievance
          </Button>
        </Link>
      </header>

      <div className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Submit a grievance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You will receive a grievance ID to track the status of your complaint.
        </p>

        <form action={formAction} className="mt-6 flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Your details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="senderName" required>
                <Input id="senderName" name="senderName" autoComplete="name" required />
              </Field>
              <Field label="Mobile" htmlFor="mobile" required hint="Used to look up your grievance later.">
                <Input id="mobile" name="mobile" type="tel" inputMode="numeric" autoComplete="tel" required />
              </Field>
              <Field label="Email" htmlFor="email">
                <Input id="email" name="email" type="email" autoComplete="email" />
              </Field>
              <Field label="District" htmlFor="district">
                <Input id="district" name="district" />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Complaint</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Field label="Subject" htmlFor="title" required>
                <Input id="title" name="title" required placeholder="Brief subject of your complaint" />
              </Field>
              <Field label="Details" htmlFor="complaintText" required>
                <Textarea id="complaintText" name="complaintText" required placeholder="Describe your grievance in detail" />
              </Field>
            </CardContent>
          </Card>

          {state?.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}

          <div>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Submitting…" : "Submit grievance"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
