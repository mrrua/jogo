"use client";

import { useState, useTransition } from "react";
import { deleteSessionAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormError } from "@/components/ui/form-message";

export function DeleteSessionButton({
  sessionId,
  gameName,
}: {
  sessionId: string;
  gameName: string;
}) {
  const [confirm, confirmDialog] = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function onDelete() {
    const ok = await confirm(
      `This removes the ${gameName} result for everyone: scores, ratings from this game, and its effect on stats and records. It can't be undone.`,
      { title: "Delete this game?", confirmLabel: "Delete game", danger: true },
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      // Deleting redirects to History, so any answer is an error.
      const result = await attempt(() => deleteSessionAction(sessionId), LOAD_FAILED);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-2">
      {confirmDialog}
      <Button type="button" variant="quiet-danger" disabled={pending} onClick={onDelete}>
        {pending ? "Deleting…" : "Delete game"}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}
