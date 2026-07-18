"use client";

import { useActionState } from "react";
import { createIntake, type IntakeState } from "@/app/actions/intake";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, Select, Field } from "@/components/ui/input";

const initial: IntakeState = { error: null };

export default function IntakePage() {
  const [state, formAction, pending] = useActionState(createIntake, initial);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">New complaint intake</h1>
        <p className="text-sm text-muted-foreground">
          Capture the complaint and its source. A grievance ID is generated on submission; you will
          then verify extracted data before registration.
        </p>
      </div>

      <form action={formAction} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Source</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Source channel" htmlFor="sourceChannel" required>
              <Select id="sourceChannel" name="sourceChannel" defaultValue="physical_letter" required>
                <option value="physical_letter">Physical letter</option>
                <option value="email">Email</option>
                <option value="web_portal">Web portal</option>
                <option value="mobile_app">Mobile app</option>
                <option value="assisted_entry">Assisted / call center</option>
                <option value="api_eoffice">API / e-office</option>
              </Select>
            </Field>
            <Field label="Received office" htmlFor="receivedOffice">
              <Input id="receivedOffice" name="receivedOffice" placeholder="e.g. Central Registry" />
            </Field>
            <Field label="Scanned document" htmlFor="scan" hint="PDF or image of the physical letter (optional). OCR runs automatically.">
              <Input id="scan" name="scan" type="file" accept="application/pdf,image/*" className="pt-2" />
            </Field>
            <Field label="Language" htmlFor="language">
              <Input id="language" name="language" placeholder="e.g. Hindi, English" />
            </Field>
            <Field label="Voice note" htmlFor="voice" hint="Audio complaint (optional). Transcribed automatically.">
              <Input id="voice" name="voice" type="file" accept="audio/*" className="pt-2" />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Complaint</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Field label="Subject" htmlFor="title">
              <Input id="title" name="title" placeholder="Short subject line" />
            </Field>
            <Field label="Complaint body" htmlFor="complaintText">
              <Textarea id="complaintText" name="complaintText" placeholder="Full text of the complaint" />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Complainant</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="senderName">
              <Input id="senderName" name="senderName" autoComplete="name" />
            </Field>
            <Field label="Mobile" htmlFor="mobile">
              <Input id="mobile" name="mobile" type="tel" inputMode="numeric" autoComplete="tel" />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" name="email" type="email" autoComplete="email" />
            </Field>
            <Field label="District" htmlFor="district">
              <Input id="district" name="district" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Postal address" htmlFor="postalAddress">
                <Textarea id="postalAddress" name="postalAddress" className="min-h-16" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {state?.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create & continue to registration"}
          </Button>
          <span className="text-xs text-muted-foreground">
            Human verification is required before the case is registered.
          </span>
        </div>
      </form>
    </div>
  );
}
