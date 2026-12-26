"use client";

import { useState, useTransition } from "react";
import { acceptJoinInviteAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-message";

export function JoinGroupButton({
  token,
  groupName,
  known,
  claimable,
  defaultName,
}: {
  token: string;
  groupName: string;
  /** They already have a seat here, so there is nothing to ask. */
  known: boolean;
  /** Players with no login, one of whom may be this person. */
  claimable: { id: string; displayName: string }[];
  defaultName: string;
}) {
  /** "" means they aren't any of the players listed. */
  const [claim, setClaim] = useState<string | null>(claimable.length ? null : "");
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-3">
      {claimable.length > 0 && (
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-semibold">Are you one of these players?</legend>
          {[...claimable, { id: "", displayName: "No, I’m new here" }].map((m) => (
            <label
              key={m.id}
              className="flex min-h-11 items-center gap-3 rounded-xl border border-[var(--color-border)] px-3 has-checked:border-[var(--color-teal)]"
            >
              <input
                type="radio"
                name="claim"
                className="h-5 w-5 shrink-0 accent-[var(--color-teal)]"
                checked={claim === m.id}
                onChange={() => setClaim(m.id)}
              />
              <span className="min-w-0 truncate">{m.displayName}</span>
            </label>
          ))}
          <p className="text-sm text-[var(--color-muted)]">
            Picking yourself keeps your past games.
          </p>
        </fieldset>
      )}
      {!known && claim === "" && (
        <div>
          <Label htmlFor="join-name">Your name in this group</Label>
          <Input id="join-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      <Button
        type="button"
        className="w-full"
        size="lg"
        disabled={pending || (!known && claim === null)}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await attempt(() => acceptJoinInviteAction(token, {
              claimMemberId: claim || undefined,
              displayName: claim ? undefined : name,
            }), LOAD_FAILED);
            if (result?.error) setError(result.error);
          });
        }}
      >
        {pending ? "Joining…" : `Join ${groupName}`}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}
