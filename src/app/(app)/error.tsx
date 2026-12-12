"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Shown inside the app shell when a page fails to load. */
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest =
    error instanceof Error && "digest" in error ? String(error.digest ?? "") : "";

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="neon-panel rounded-3xl p-6 space-y-4 text-center">
        <p className="stat-number text-5xl text-[var(--color-amber)]">Oops</p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">
          Something went wrong
        </h1>
        <p className="text-[var(--color-muted)]">
          This page didn&apos;t load. Your games are safe. Try again, or head
          back to the scoreboard.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={() => retry()}>
            Try again
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-4 text-sm font-semibold"
          >
            Scoreboard
          </Link>
        </div>
        {digest && (
          <p className="text-xs text-[var(--color-muted)]">Error code: {digest}</p>
        )}
      </div>
    </div>
  );
}
