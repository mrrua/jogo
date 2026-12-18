"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  changePasswordAction,
  deleteAccountAction,
  updateAccountNameAction,
} from "@/lib/account-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-message";

function Status({ error, success }: { error: string | null; success: string | null }) {
  if (error) {
    return <FormError>{error}</FormError>;
  }
  if (success) return <p className="text-sm text-[var(--color-teal)]">{success}</p>;
  return null;
}

function useFormAction(
  action: (fd: FormData) => Promise<{ error?: string; success?: string }>,
  onSuccess?: (form: HTMLFormElement, message: string) => void,
) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await action(fd);
      if (result.error) setError(result.error);
      else if (result.success) {
        setSuccess(result.success);
        onSuccess?.(form, result.success);
      }
    });
  }
  return { error, success, pending, onSubmit };
}

export function AccountNameForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const { error, success, pending, onSubmit } = useFormAction(
    updateAccountNameAction,
    () => router.refresh(),
  );
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <Label htmlFor="account-name">Your name</Label>
      <div className="flex flex-wrap items-end gap-2">
        <Input
          id="account-name"
          name="name"
          defaultValue={initialName}
          autoComplete="name"
          required
          maxLength={60}
          className="min-w-[12rem] flex-1"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      <p className="text-xs text-[var(--color-muted)]">
        Shown as “recorded by” on games. A group owner can change your player
        name on the group’s Members page.
      </p>
      <Status error={error} success={success} />
    </form>
  );
}

export function ChangePasswordForm({ email }: { email: string }) {
  const { error, success, pending, onSubmit } = useFormAction(
    changePasswordAction,
    (form) => form.reset(),
  );
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {/* Lets password managers attach the new password to the right login. */}
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <div>
        <Label htmlFor="currentPassword">Current password</Label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="newPassword">New password</Label>
          <Input
            id="newPassword"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        <div>
          <Label htmlFor="confirmPassword">Repeat new password</Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
      </div>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Changing…" : "Change password"}
      </Button>
      <Status error={error} success={success} />
    </form>
  );
}

export function DeleteAccountForm({
  blocking,
  deletedGroups,
}: {
  blocking: { id: string; name: string }[];
  deletedGroups: { id: string; name: string; games: number }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { error, pending, onSubmit } = useFormAction(deleteAccountAction, () => {
    router.replace("/");
    router.refresh();
  });

  if (blocking.length > 0) {
    return (
      <p className="text-sm text-[var(--color-ink-soft)]">
        You’re the primary owner of{" "}
        <strong>{blocking.map((g) => g.name).join(", ")}</strong>, which other
        people use. Transfer ownership to a co-owner (switch to that group,
        then use Transfer ownership above) before deleting your account.
      </p>
    );
  }

  if (!open) {
    return (
      <Button type="button" variant="danger" size="sm" onClick={() => setOpen(true)}>
        Delete my account…
      </Button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <ul className="list-disc pl-5 text-sm text-[var(--color-ink-soft)] space-y-1">
        <li>You’ll be signed out and can’t sign in with this email again unless you sign up fresh.</li>
        {deletedGroups.length > 0 && (
          <li>
            These groups only you use will be <strong>deleted with all their games</strong>:{" "}
            {deletedGroups
              .map((g) => `${g.name} (${g.games} game${g.games === 1 ? "" : "s"})`)
              .join(", ")}
            .
          </li>
        )}
        <li>In other groups your player and results stay, marked as a former member.</li>
        <li>This can’t be undone.</li>
      </ul>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="delete-password">Password</Label>
          <Input
            id="delete-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        <div>
          <Label htmlFor="delete-confirm">Type DELETE</Label>
          <Input id="delete-confirm" name="confirm" autoComplete="off" required />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" size="sm" disabled={pending}>
          {pending ? "Deleting…" : "Permanently delete account"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <Status error={error} success={null} />
    </form>
  );
}
