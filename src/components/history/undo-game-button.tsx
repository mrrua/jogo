"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { undoRecordedSessionAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormError } from "@/components/ui/form-message";

/** Undo for whoever recorded the game, for as long as they can delete it. */
export function UndoGameButton({
  sessionId,
  gameName,
  remainingMs,
}: {
  sessionId: string;
  gameName: string;
  remainingMs: number;
}) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), remainingMs);
    return () => clearTimeout(timer);
  }, [remainingMs]);

  async function undo() {
    const ok = await confirm(
      `This takes the ${gameName} result back out, along with anything added to it since.`,
      { title: "Undo this game?", confirmLabel: "Undo game", danger: true },
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      const result = await attempt(() => undoRecordedSessionAction(sessionId), LOAD_FAILED);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      router.push("/history");
      router.refresh();
    });
  }

  if (expired && !pending && !error) return null;
  return (
    <>
      {confirmDialog}
      {!expired && (
        <Button type="button" variant="ghost" disabled={pending} onClick={undo}>
          {pending ? "Undoing…" : "Undo"}
        </Button>
      )}
      <FormError className="basis-full">{error}</FormError>
    </>
  );
}
