"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { undoRecordedSessionAction } from "@/lib/actions";

const VISIBLE_MS = 15_000;

// Games already announced, so Back doesn't bring the message up again.
const announced = new Set<string>();

/**
 * Confirms a save once, with Undo for a game that was only just recorded. The
 * address loses its ?recorded and ?photo parts, so a reload stays quiet.
 */
export function RecordedNotice({
  sessionId,
  recorded,
  photoFailed,
}: {
  sessionId: string;
  /** "now" for a new game, "earlier" when a previous attempt had saved it. */
  recorded: "now" | "earlier" | null;
  photoFailed: boolean;
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(
    () => (recorded != null || photoFailed) && !announced.has(sessionId),
  );
  const [photoNote, setPhotoNote] = useState(photoFailed && visible);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;
    announced.add(sessionId);
    window.history.replaceState(null, "", window.location.pathname);
    timer.current = setTimeout(() => setVisible(false), VISIBLE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [visible, sessionId]);

  function undo() {
    // Stay up until the answer is in.
    if (timer.current) clearTimeout(timer.current);
    setError(null);
    startTransition(async () => {
      try {
        const result = await undoRecordedSessionAction(sessionId);
        if ("error" in result && result.error) {
          setError(result.error);
          return;
        }
        setVisible(false);
        router.push("/history");
        router.refresh();
      } catch {
        setError("Couldn’t undo. Check your connection and try again.");
      }
    });
  }

  return (
    <>
      {photoNote && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-2 text-sm"
        >
          <p className="py-1.5">
            The game is saved, but the photo didn’t upload.{" "}
            <a href="#highlight" className="font-semibold underline underline-offset-2">
              Add it again below
            </a>
            .
          </p>
          <button
            type="button"
            className="min-h-11 shrink-0 text-sm text-[var(--color-ink-soft)]"
            onClick={() => setPhotoNote(false)}
          >
            Dismiss
          </button>
        </div>
      )}
      {visible && recorded && (
        <div className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--bottom-nav)+0.75rem)] z-50 flex justify-center md:bottom-6">
          <div
            role="status"
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel-elevated)] py-1 pl-4 pr-2 shadow-[0_8px_28px_rgba(0,0,0,0.35)]"
          >
            <p className="flex-1 py-2 text-sm font-medium">
              {error ??
                (recorded === "earlier"
                  ? "Your first try did save this game. Check the result is right."
                  : "Game recorded.")}
            </p>
            {recorded === "now" && (
              <button
                type="button"
                disabled={pending}
                className="min-h-11 px-2 text-sm font-bold text-[var(--color-amber)]"
                onClick={undo}
              >
                {pending ? "Undoing…" : error ? "Try again" : "Undo"}
              </button>
            )}
            <button
              type="button"
              className="min-h-11 px-2 text-sm text-[var(--color-muted)]"
              onClick={() => setVisible(false)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
}
