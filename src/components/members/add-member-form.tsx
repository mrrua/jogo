"use client";

import { useState } from "react";
import { addMemberAction } from "@/lib/actions";
import { AVATAR_COLORS } from "@/lib/utils";
import { AvatarColorPicker } from "@/components/members/avatar-color-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-message";

export function AddMemberForm({ isGuest = false }: { isGuest?: boolean }) {
  const idPrefix = isGuest ? "guest" : "member";
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [inviteFailed, setInviteFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [color, setColor] = useState<string>(AVATAR_COLORS[1]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setAdded(null);
    setInviteFailed(false);
    const formData = new FormData(e.currentTarget);
    formData.set("avatarColor", color);
    if (isGuest) formData.set("isGuest", "1");
    let result: Awaited<ReturnType<typeof addMemberAction>>;
    try {
      result = await addMemberAction(formData);
    } catch {
      setPending(false);
      setError("Couldn’t reach Jogo. Check your connection and try again.");
      return;
    }
    setPending(false);
    if ("error" in result && result.error) {
      setError(result.error);
      return;
    }
    if ("invite" in result) {
      setAdded(
        result.invite === "sent"
          ? `${result.name} added. Invite sent to ${email}.`
          : result.invite === "linked"
            ? `${result.name} added. They already have a Jogo account, so the group shows up for them next time they open Jogo.`
            : `${result.name} added.`,
      );
      setInviteFailed(result.invite === "failed");
    }
    setName("");
    setEmail("");
    setColor(AVATAR_COLORS[1]);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Label htmlFor={`${idPrefix}-displayName`}>Name</Label>
        <Input
          id={`${idPrefix}-displayName`}
          name="displayName"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-email`}>
          {isGuest ? "Email (optional)" : "Invite email (optional)"}
        </Label>
        <Input
          id={`${idPrefix}-email`}
          name="email"
          type="email"
          placeholder={
            isGuest
              ? "If they have an account, we link it; otherwise we invite"
              : "When they sign up, they’ll join this group"
          }
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--color-muted)]">
          {isGuest
            ? "Guests aren’t auto-selected for new games. Add an email to link an existing account or send an invite."
            : "Optional for kids. Add one for people who should see shared history after they create an account."}
        </p>
      </div>
      <div>
        <Label>Avatar color</Label>
        <div className="mt-2">
          <AvatarColorPicker value={color} onChange={setColor} />
        </div>
      </div>
      <FormError>{error}</FormError>
      <div role="status" className="space-y-2 empty:sr-only">
        {added && <p className="text-sm text-[var(--color-teal)]">{added}</p>}
        {inviteFailed && (
          <FormError className="border-[var(--color-amber)]/40 bg-[var(--color-amber)]/10 text-[var(--color-ink)]">
            The invite email didn’t send. Share a join link with them instead.
          </FormError>
        )}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : isGuest ? "Add guest" : "Add member"}
      </Button>
    </form>
  );
}
