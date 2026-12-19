"use client";

import { useState, useTransition } from "react";
import { leaveGroupAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormError } from "@/components/ui/form-message";

export function LeaveGroupButton({ groupName }: { groupName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  async function onLeave() {
    if (
      !(await confirm(
        "You’ll become an ex-member. Past games and stats stay in the group history, but you’ll lose access until you’re invited again.",
        { title: `Leave ${groupName}?`, confirmLabel: "Leave group", danger: true },
      ))
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      // Leaving redirects, so any answer is an error.
      const result = await attempt(() => leaveGroupAction(), LOAD_FAILED);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-2">
      {confirmDialog}
      <Button
        type="button"
        variant="danger"
        size="sm"
        disabled={pending}
        onClick={onLeave}
      >
        {pending ? "Leaving…" : "Leave group"}
      </Button>
      <p className="text-xs text-[var(--color-muted)]">
        Leaves you as an ex-member. History stays; you won’t appear in new games.
      </p>
      <FormError>{error}</FormError>
    </div>
  );
}
