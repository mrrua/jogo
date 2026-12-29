"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, FormSuccess } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteMemberAction } from "@/lib/actions";
import { attempt, LOAD_FAILED } from "@/lib/attempt";

type Props = {
  memberId: string;
  memberName: string;
  email: string | null;
  joined: boolean;
};

/**
 * Invite or Resend on a member card, for owners. Stays on the card after they
 * join, so the result of the last invite can still be read.
 */
export function MemberInvite({ memberId, memberName, email, joined }: Props) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  async function send(address: string): Promise<string | null> {
    setSent(null);
    setFailed(null);
    const result = await attempt(
      () => inviteMemberAction(memberId, address),
      LOAD_FAILED,
    );
    if (!("invite" in result)) return result.error ?? LOAD_FAILED;
    setOpen(false);
    if (result.invite === "sent") {
      setSent(`Invite sent to ${result.email}.`);
    } else if (result.invite === "linked") {
      setSent("They already have a Jogo account, so they’ve joined.");
    } else {
      setFailed(
        "The email is saved, but the invite didn’t send. Try Resend, or share a join link.",
      );
    }
    return null;
  }

  return (
    <>
      {!joined && (
        // Above the card's own link. The negative margin keeps a full-size tap
        // target without making the card taller.
        <button
          type="button"
          aria-label={`${email ? "Resend invite to" : "Invite"} ${memberName}`}
          onClick={() => setOpen(true)}
          className="relative z-10 -my-2.5 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[var(--color-teal)] underline underline-offset-2"
        >
          {email ? "Resend" : "Invite"}
        </button>
      )}
      <div className={sent || failed ? "order-last basis-full" : "sr-only"}>
        <FormSuccess>{sent}</FormSuccess>
        <FormError>{failed}</FormError>
      </div>
      {open && (
        <InviteDialog
          memberName={memberName}
          email={email}
          onSend={send}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function InviteDialog({
  memberName,
  email,
  onSend,
  onClose,
}: {
  memberName: string;
  email: string | null;
  /** Resolves to an error to show, or null once it is done. */
  onSend: (address: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [address, setAddress] = useState(email ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setError(await onSend(address));
    setPending(false);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onClose();
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel-elevated)] p-0 text-[var(--color-ink)] shadow-[var(--glow-cyan)] backdrop:bg-black/60"
    >
      <form onSubmit={onSubmit} className="space-y-4 p-5">
        <h2
          id={`${id}-title`}
          className="break-words font-[family-name:var(--font-display)] text-2xl"
        >
          {email ? `Resend ${memberName}’s invite` : `Invite ${memberName}`}
        </h2>
        <div>
          <Label htmlFor={`${id}-email`}>Their email</Label>
          <Input
            id={`${id}-email`}
            type="email"
            required
            autoFocus
            autoComplete="off"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            They join once they sign up with this email and confirm it. Their
            past games stay with them.
          </p>
        </div>
        <FormError>{error}</FormError>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Sending…" : email ? "Resend invite" : "Send invite"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
