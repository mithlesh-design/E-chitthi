"use client";

import { useTransition } from "react";
import { translateCaseAction } from "@/app/actions/triage";
import { Button } from "@/components/ui/button";
import { Languages } from "lucide-react";

export function TranslateButton({ caseId }: { caseId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => start(() => translateCaseAction(caseId))}
    >
      <Languages /> {pending ? "Translating…" : "Translate to English"}
    </Button>
  );
}
