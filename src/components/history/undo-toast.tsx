"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { undoRecordedSessionAction } from "@/lib/actions";

export function UndoRecordToast({
  sessionId,
  enabled,
}: {
  sessionId: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(enabled);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!enabled) return;
    const t = setTimeout(() => setVisible(false), 15000);
    return () => clearTimeout(t);
  }, [enabled]);

  if (!visible) return null;

  return (
    <div className="fixed bottom-24 md:bottom-6 inset-x-4 z-50 flex justify-center pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel-elevated)] px-4 py-3 shadow-[var(--glow-cyan)] max-w-md w-full">
        <p className="flex-1 text-sm font-medium">Game logged.</p>
        <button
          type="button"
          disabled={pending}
          className="text-sm font-bold text-[var(--color-amber)]"
          onClick={() => {
            startTransition(async () => {
              const result = await undoRecordedSessionAction(sessionId);
              if (!result?.error) {
                setVisible(false);
                router.push("/history");
                router.refresh();
              }
            });
          }}
        >
          {pending ? "Undoing…" : "Undo"}
        </button>
        <button
          type="button"
          className="text-sm text-[var(--color-muted)]"
          onClick={() => setVisible(false)}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
