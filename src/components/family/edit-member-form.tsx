"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  deleteMemberAction,
  retireMemberAction,
  unretireMemberAction,
  updateMemberAction,
} from "@/lib/actions";
import { AvatarColorPicker } from "@/components/family/avatar-color-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  member: {
    id: string;
    displayName: string;
    email: string | null;
    avatarColor: string;
    role: string;
    retiredAt: Date | string | null;
  };
  gamesPlayed: number;
  canEditEmail: boolean;
};

export function EditMemberForm({ member, gamesPlayed, canEditEmail }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState(member.displayName);
  const [email, setEmail] = useState(member.email ?? "");
  const [color, setColor] = useState(member.avatarColor);
  const retired = Boolean(member.retiredAt);
  const isOwner = member.role === "owner";

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    const formData = new FormData();
    formData.set("memberId", member.id);
    formData.set("displayName", name);
    formData.set("email", email);
    formData.set("avatarColor", color);
    const result = await updateMemberAction(formData);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setMessage("Saved.");
    router.refresh();
  }

  async function onRetire() {
    setPending(true);
    setError(null);
    setMessage(null);
    const result = await retireMemberAction(member.id);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setMessage("Retired from play.");
    router.refresh();
  }

  async function onUnretire() {
    setPending(true);
    setError(null);
    setMessage(null);
    const result = await unretireMemberAction(member.id);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setMessage("Back in the roster.");
    router.refresh();
  }

  async function onRemove() {
    if (
      !window.confirm(
        `Remove ${member.displayName}? This can’t be undone.`,
      )
    ) {
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    const result = await deleteMemberAction(member.id);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    router.push("/members");
    router.refresh();
  }

  return (
    <form onSubmit={onSave} className="space-y-4">
      <div>
        <Label htmlFor="edit-displayName">Name</Label>
        <Input
          id="edit-displayName"
          name="displayName"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div>
        <Label htmlFor="edit-email">Login email</Label>
        {canEditEmail ? (
          <>
            <Input
              id="edit-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Optional — links when they sign up"
            />
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Add an email so they can sign in and see shared history.
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
            {member.email ?? "No email"}{" "}
            <span className="text-[var(--color-muted)]">
              (owner email stays tied to the account)
            </span>
          </p>
        )}
      </div>

      <div>
        <Label>Avatar color</Label>
        <div className="mt-2">
          <AvatarColorPicker value={color} onChange={setColor} />
        </div>
      </div>

      {error && (
        <p className="text-sm text-[#ff8fa3] bg-[#ff2d55]/15 border border-[#ff2d55]/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      {message && (
        <p className="text-sm text-[var(--color-teal)] bg-[var(--color-teal)]/10 border border-[var(--color-teal)]/30 rounded-lg px-3 py-2">
          {message}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        {!isOwner &&
          (retired ? (
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={onUnretire}
            >
              Unretire
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={onRetire}
            >
              Retire
            </Button>
          ))}
        {!isOwner && gamesPlayed === 0 && (
          <Button
            type="button"
            variant="danger"
            disabled={pending}
            onClick={onRemove}
          >
            Remove
          </Button>
        )}
      </div>

      {!isOwner && gamesPlayed > 0 && (
        <p className="text-xs text-[var(--color-muted)]">
          They’ve played {gamesPlayed} game{gamesPlayed === 1 ? "" : "s"}, so
          they can be retired but not removed.
        </p>
      )}
    </form>
  );
}
