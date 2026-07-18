"use client";

import { useActionState, useState, useTransition } from "react";
import { saveDraft, draftWithAI, type DraftState } from "@/app/actions/correspondence";
import { TEMPLATES } from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Field } from "@/components/ui/input";
import { Sparkles } from "lucide-react";

const initial: DraftState = { error: null };

type Dept = { id: string; name: string };

export function DraftComposer({ caseId, departments }: { caseId: string; departments: Dept[] }) {
  const [state, formAction, saving] = useActionState(saveDraft, initial);
  const [templateKey, setTemplateKey] = useState(TEMPLATES[0].key);
  const [departmentId, setDepartmentId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [generating, start] = useTransition();

  const template = TEMPLATES.find((t) => t.key === templateKey)!;
  const needsDept = template.type === "forwarding_letter" || template.type === "reminder_notice";

  function handleAI() {
    start(async () => {
      const dept = departments.find((d) => d.id === departmentId);
      const res = await draftWithAI({ caseId, templateKey, departmentName: dept?.name });
      setSubject(res.subject);
      setBody(res.body);
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="caseId" value={caseId} />
      <input type="hidden" name="type" value={template.type} />
      <input type="hidden" name="targetDepartmentId" value={needsDept ? departmentId : ""} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Template" htmlFor="template">
          <Select
            id="template"
            value={templateKey}
            onChange={(e) => setTemplateKey(e.target.value)}
          >
            {TEMPLATES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        {needsDept && (
          <Field label="Target department" htmlFor="department" required>
            <Select
              id="department"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              required
            >
              <option value="">Select department…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>

      <Button type="button" variant="secondary" size="sm" onClick={handleAI} disabled={generating}>
        <Sparkles /> {generating ? "Drafting…" : "AI-assisted draft"}
      </Button>

      <Field label="Subject" htmlFor="subject" required>
        <Input id="subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
      </Field>
      <Field label="Letter body" htmlFor="body" hint="Edit before submitting for approval. Nothing dispatches without the full approval chain." required>
        <Textarea
          id="body"
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="min-h-64 font-mono text-xs"
          required
        />
      </Field>

      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save draft"}
        </Button>
      </div>
    </form>
  );
}
