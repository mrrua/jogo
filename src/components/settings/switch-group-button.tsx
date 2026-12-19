"use client";

import { useState, useTransition } from "react";
import { setActiveGroupAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { canLeavePage } from "@/lib/leave-guard";
import { FormError } from "@/components/ui/form-message";

export function SwitchGroupButton({
  groupId,
  next,
  className,
  children,
}: {
  groupId: string;
  /** Where to go after switching; Home unless given. */
  next?: "/settings";
  className?: string;
  children: React.ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function onSwitch() {
    if (!(await canLeavePage())) return;
    setError(null);
    startTransition(async () => {
      const result = await attempt(() => setActiveGroupAction(groupId, next), LOAD_FAILED);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <>
      <button type="button" disabled={pending} onClick={onSwitch} className={className}>
        {pending ? "Switching…" : children}
      </button>
      <FormError className="mt-1">{error}</FormError>
    </>
  );
}
