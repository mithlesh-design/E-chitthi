"use client";

import { useActionState } from "react";
import { confirmRegistration, type RegistrationState } from "@/app/actions/registration";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Field } from "@/components/ui/input";
import { AlertTriangle } from "lucide-react";

const initial: RegistrationState = { error: null };

type CaseData = {
  id: string;
  title: string | null;
  complaintText: string | null;
  language: string | null;
  category: string | null;
  subcategory: string | null;
  district: string | null;
  priority: "low" | "normal" | "high" | "urgent";
  urgencyFlag: boolean;
};

export function RegistrationForm({
  data,
  lowConfidence,
}: {
  data: CaseData;
  lowConfidence: boolean;
}) {
  const [state, formAction, pending] = useActionState(confirmRegistration, initial);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="caseId" value={data.id} />

      {lowConfidence && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>
            Low-confidence extraction. AI could not read this reliably — verify every field before
            registering.
          </span>
        </div>
      )}

      <Field label="Subject" htmlFor="title">
        <Input id="title" name="title" defaultValue={data.title ?? ""} />
      </Field>
      <Field label="Complaint body" htmlFor="complaintText">
        <Textarea id="complaintText" name="complaintText" defaultValue={data.complaintText ?? ""} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="category">
          <Input id="category" name="category" defaultValue={data.category ?? ""} />
        </Field>
        <Field label="Subcategory" htmlFor="subcategory">
          <Input id="subcategory" name="subcategory" defaultValue={data.subcategory ?? ""} />
        </Field>
        <Field label="District" htmlFor="district">
          <Input id="district" name="district" defaultValue={data.district ?? ""} />
        </Field>
        <Field label="Language" htmlFor="language">
          <Input id="language" name="language" defaultValue={data.language ?? ""} />
        </Field>
        <Field label="Priority" htmlFor="priority" required>
          <Select id="priority" name="priority" defaultValue={data.priority}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
          <input
            type="checkbox"
            name="urgencyFlag"
            defaultChecked={data.urgencyFlag}
            className="size-4 rounded border-input"
          />
          Vulnerability / urgency flag
        </label>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Registering…" : "Confirm & register"}
        </Button>
        <span className="text-xs text-muted-foreground">Moves the case to Registered.</span>
      </div>
    </form>
  );
}
