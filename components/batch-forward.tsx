"use client";

import { useActionState, useState, useTransition } from "react";
import { batchForwardAction, draftCoveringLetter, type GroupState } from "@/app/actions/groups";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Field } from "@/components/ui/input";
import { Sparkles, Send } from "lucide-react";

const initial: GroupState = { error: null };
type Dept = { id: string; name: string };

export function BatchForward({ groupId, departments }: { groupId: string; departments: Dept[] }) {
  const [state, formAction, submitting] = useActionState(batchForwardAction, initial);
  const [departmentId, setDepartmentId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [generating, start] = useTransition();

  function handleAI() {
    start(async () => {
      const dept = departments.find((d) => d.id === departmentId);
      const res = await draftCoveringLetter(groupId, dept?.name);
      setSubject(res.subject);
      setBody(res.body);
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="targetDepartmentId" value={departmentId} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Target department" htmlFor="dept" required>
          <Select id="dept" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
            <option value="">Select department…</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Dispatch channel" htmlFor="channel" required>
          <Select id="channel" name="channel" defaultValue="dept_portal">
            <option value="official_email">Official email</option>
            <option value="dept_portal">Department portal</option>
            <option value="api">API</option>
            <option value="eoffice">e-office</option>
            <option value="hard_copy">Hard copy</option>
          </Select>
        </Field>
      </div>

      <Button type="button" variant="secondary" size="sm" onClick={handleAI} disabled={generating || !departmentId}>
        <Sparkles /> {generating ? "Drafting…" : "AI-assisted covering letter"}
      </Button>

      <Field label="Subject" htmlFor="subject" required>
        <Input id="subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
      </Field>
      <Field label="Common covering letter" htmlFor="body" required hint="One signed letter dispatched to the department for every case in the group.">
        <Textarea id="body" name="body" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-56 font-mono text-xs" required />
      </Field>

      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}

      <div>
        <Button type="submit" disabled={submitting}>
          <Send /> {submitting ? "Dispatching…" : "Sign & batch-forward"}
        </Button>
      </div>
    </form>
  );
}
