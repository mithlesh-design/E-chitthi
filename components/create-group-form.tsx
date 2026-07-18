"use client";

import { useActionState } from "react";
import { createGroupAction, type GroupState } from "@/app/actions/groups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Layers } from "lucide-react";

const initial: GroupState = { error: null };

export function CreateGroupForm({
  category,
  district,
  caseIds,
}: {
  category: string;
  district: string | null;
  caseIds: string[];
}) {
  const [state, formAction, pending] = useActionState(createGroupAction, initial);
  const defaultTitle = `${category}${district ? ` — ${district}` : ""} (${caseIds.length})`;

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      {caseIds.map((id) => (
        <input key={id} type="hidden" name="caseIds" value={id} />
      ))}
      <input type="hidden" name="category" value={category} />
      <Input name="title" defaultValue={defaultTitle} className="h-9 w-64" aria-label="Group title" />
      <Button type="submit" size="sm" disabled={pending}>
        <Layers /> {pending ? "Creating…" : "Create group"}
      </Button>
      {state?.error && <p className="w-full text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
