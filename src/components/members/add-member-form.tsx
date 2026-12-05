"use client";

import { useState } from "react";
import { addMemberAction } from "@/lib/actions";
import { AVATAR_COLORS } from "@/lib/utils";
import { AvatarColorPicker } from "@/components/members/avatar-color-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AddMemberForm({ isGuest = false }: { isGuest?: boolean }) {
  const idPrefix = isGuest ? "guest" : "member";
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [color, setColor] = useState<string>(AVATAR_COLORS[1]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    formData.set("avatarColor", color);
    if (isGuest) formData.set("isGuest", "1");
    const result = await addMemberAction(formData);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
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
      {error && (
        <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : isGuest ? "Add guest" : "Add member"}
      </Button>
    </form>
  );
}
