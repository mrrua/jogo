"use client";

import { useState, useTransition } from "react";
import { setIncludeGuestsAction } from "@/lib/actions";
import { attempt } from "@/lib/attempt";

export function GuestStatsToggle({ includeGuests }: { includeGuests: boolean }) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-sm text-[var(--color-ink-soft)]">
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0 accent-[var(--color-teal)]"
        checked={includeGuests}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setFailed(false);
          startTransition(async () => {
            const result = await attempt(() => setIncludeGuestsAction(next));
            if (result?.error) setFailed(true);
          });
        }}
      />
      Include guests in stats
      {failed && (
        <span role="alert" className="text-[var(--color-danger)]">
          Couldn’t save. Try again.
        </span>
      )}
    </label>
  );
}
