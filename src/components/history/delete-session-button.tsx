"use client";

import { useState, useTransition } from "react";
import { deleteSessionAction } from "@/lib/actions";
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
      try {
        await deleteSessionAction(sessionId);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't delete this game.");
      }
    });
  }

  return (
    <div className="space-y-2">
      {confirmDialog}
      <Button type="button" variant="danger" disabled={pending} onClick={onDelete}>
        {pending ? "Deleting…" : "Delete session"}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}
