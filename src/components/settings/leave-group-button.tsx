"use client";

import { useState } from "react";
import { leaveGroupAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";

export function LeaveGroupButton({ groupName }: { groupName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onLeave() {
    if (
      !window.confirm(
        `Leave ${groupName}? You’ll become an ex-member. Past games and stats stay in the group history, but you’ll lose access until you’re invited again.`,
      )
    ) {
      return;
    }
    setPending(true);
    setError(null);
    const result = await leaveGroupAction();
    // redirect throws; if we get a result it's an error
    setPending(false);
    if (result?.error) {
      setError(result.error);
    }
  }

  return (
    <div className="space-y-2">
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
      {error && <p className="text-sm text-[#ff8fa3]">{error}</p>}
    </div>
  );
}
