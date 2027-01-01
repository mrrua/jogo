"use client";

import { useState } from "react";
import { createJoinLinkAction, keepGuestsAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { JoinShare } from "@/components/members/join-share";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";

/**
 * After an owner records a game with people who can't see it: a code they can
 * scan to join, and in a brand-new group a way to keep them as members.
 */
export function InviteTable({
  sessionId,
  names,
  guestNames,
  token: initialToken,
  origin,
}: {
  sessionId: string;
  /** Who played and has no login, in words. */
  names: string;
  /** Guests to offer as members, in words. Null when that isn't offered. */
  guestNames: string | null;
  token: string | null;
  origin: string;
}) {
  const [token, setToken] = useState(initialToken);
  const [open, setOpen] = useState(false);
  const [kept, setKept] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function showCode() {
    setError(null);
    if (!token) {
      setPending(true);
      const result = await attempt(() => createJoinLinkAction(), LOAD_FAILED);
      setPending(false);
      if (!("token" in result) || !result.token) {
        setError(result.error ?? LOAD_FAILED);
        return;
      }
      setToken(result.token);
    }
    setOpen(true);
  }

  async function keepGuests() {
    setError(null);
    setPending(true);
    const result = await attempt(() => keepGuestsAction(sessionId), LOAD_FAILED);
    setPending(false);
    if (result.error) setError(result.error);
    else setKept(guestNames);
  }

  return (
    <section className="space-y-3 rounded-3xl border border-[var(--color-cyan)]/40 bg-[var(--color-panel)] p-5">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-xl">
          Let them see it too
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {names} can’t see this game yet. When they join, they pick their name
          and keep their results.
        </p>
      </div>
      {open && token ? (
        <JoinShare token={token} origin={origin} />
      ) : (
        <Button type="button" disabled={pending} onClick={showCode}>
          Show join code
        </Button>
      )}
      {(guestNames || kept) && (
        <div className="space-y-2 border-t border-[var(--color-divider)] pt-3">
          {kept ? (
            <p role="status" className="text-sm font-medium">
              {kept} will be picked for new games from now on.
            </p>
          ) : (
            <>
              <p className="text-sm text-[var(--color-muted)]">
                {guestNames} played as guests, so they’re left out of stats and
                aren’t picked for new games. Regulars should be members.
              </p>
              <Button type="button" variant="secondary" disabled={pending} onClick={keepGuests}>
                Make them members
              </Button>
            </>
          )}
        </div>
      )}
      <FormError>{error}</FormError>
    </section>
  );
}
