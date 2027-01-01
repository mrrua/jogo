"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  deleteMemberAction,
  removeAccessAction,
  retireMemberAction,
  setMemberRoleAction,
  unretireMemberAction,
  updateMemberAction,
} from "@/lib/actions";
import { mergeMemberAction } from "@/lib/member-merge";
import { attempt } from "@/lib/attempt";
import { AvatarColorPicker } from "@/components/members/avatar-color-picker";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError, FormSuccess } from "@/components/ui/form-message";
import { useUnsavedChanges } from "@/components/ui/use-unsaved-changes";

type Props = {
  member: {
    id: string;
    displayName: string;
    email: string | null;
    avatarColor: string;
    role: string;
    userId: string | null;
    retiredAt: Date | string | null;
    isGuest: boolean;
  };
  gamesPlayed: number;
  canEditEmail: boolean;
  isPrimaryMember: boolean;
  /** Everyone else in the group, to merge this player into. */
  others: { id: string; displayName: string }[];
};

export function EditMemberForm({
  member,
  gamesPlayed,
  canEditEmail,
  isPrimaryMember,
  others,
}: Props) {
  const [mergeInto, setMergeInto] = useState("");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  /** Set after a change that the user can take straight back (Undo). */
  const [undoable, setUndoable] = useState<"retire" | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [name, setName] = useState(member.displayName);
  const [email, setEmail] = useState(member.email ?? "");
  const [color, setColor] = useState(member.avatarColor);
  const [isGuest, setIsGuest] = useState(member.isGuest);
  const typed = JSON.stringify([name.trim(), email.trim(), color, isGuest]);
  const [saved, setSaved] = useState(typed);
  const allowLeaving = useUnsavedChanges(typed !== saved, () =>
    confirm(`Your changes to ${member.displayName} will be lost.`, {
      title: "Leave without saving?",
      confirmLabel: "Leave",
      cancelLabel: "Keep editing",
      danger: true,
    }),
  );
  const retired = Boolean(member.retiredAt);
  const isCoOwner = member.role === "owner" && !isPrimaryMember;
  const isRegularMember = member.role !== "owner";
  const canBeGuest = !isPrimaryMember && member.role !== "owner";

  /** Run a change and say how it went. The buttons always come back. */
  async function run(
    change: () => Promise<{ error?: string; success?: boolean }>,
    /** Leave out when the page is about to close. */
    done?: string,
  ) {
    setPending(true);
    setError(null);
    setMessage(null);
    setUndoable(null);
    const result = await attempt(change);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return false;
    }
    if (done) {
      setMessage(done);
      router.refresh();
    }
    return true;
  }

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData();
    formData.set("memberId", member.id);
    formData.set("displayName", name);
    formData.set("email", email);
    formData.set("avatarColor", color);
    formData.set("isGuest", canBeGuest && isGuest ? "1" : "0");
    if (await run(() => updateMemberAction(formData), "Saved.")) setSaved(typed);
  }

  async function onRetire() {
    if (await run(() => retireMemberAction(member.id), "Retired from play.")) {
      setUndoable("retire");
    }
  }

  const onUnretire = () =>
    run(() => unretireMemberAction(member.id), "Back in the roster.");

  async function onRemoveAccess() {
    if (
      !(await confirm(
        "They can’t see this group any more, starting now. They’re also retired, their public card is turned off, and the group’s join link stops working so it can’t let them back in. Their results stay.",
        {
          title: `Remove ${member.displayName}’s access?`,
          confirmLabel: "Remove access",
          danger: true,
        },
      ))
    ) {
      return;
    }
    if (
      await run(
        () => removeAccessAction(member.id),
        "Access removed. Create a new join link when you next invite someone.",
      )
    ) {
      setEmail("");
      setSaved(JSON.stringify([name.trim(), "", color, isGuest]));
    }
  }

  async function onRemove() {
    if (
      !(await confirm("This can’t be undone.", {
        title: `Remove ${member.displayName}?`,
        confirmLabel: "Remove",
        danger: true,
      }))
    ) {
      return;
    }
    if (!(await run(() => deleteMemberAction(member.id)))) return;
    allowLeaving();
    router.push("/members");
    router.refresh();
  }

  async function onMerge() {
    const target = others.find((m) => m.id === mergeInto);
    if (!target) return;
    if (
      !(await confirm(
        `${member.displayName}’s games, ratings and achievements move to ${target.displayName}, and ${member.displayName} is removed. This can’t be undone.`,
        {
          title: `Merge into ${target.displayName}?`,
          confirmLabel: "Merge",
          danger: true,
        },
      ))
    ) {
      return;
    }
    if (!(await run(() => mergeMemberAction(member.id, target.id)))) return;
    allowLeaving();
    router.push(`/players/${target.id}`);
    router.refresh();
  }

  async function onPromote() {
    if (
      !(await confirm(
        "Co-owners can manage members and edit or delete any game result. You can remove co-owner status later from this page.",
        {
          title: `Make ${member.displayName} a co-owner?`,
          confirmLabel: "Make co-owner",
        },
      ))
    ) {
      return;
    }
    await run(
      () => setMemberRoleAction(member.id, "owner"),
      "Promoted to co-owner.",
    );
  }

  async function onDemote() {
    if (
      !(await confirm(
        "They go back to member: they can record games and edit or delete their own results for 15 minutes.",
        {
          title: `Remove co-owner status from ${member.displayName}?`,
          confirmLabel: "Remove co-owner",
          danger: true,
        },
      ))
    ) {
      return;
    }
    await run(
      () => setMemberRoleAction(member.id, "member"),
      "Moved back to member.",
    );
  }

  return (
    <form onSubmit={onSave} className="space-y-4">
      {confirmDialog}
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
              {isPrimaryMember
                ? "(primary owner email stays tied to the account)"
                : "(owner email stays tied to the account)"}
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

      <label className="flex min-h-11 items-start gap-3 py-2 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5 shrink-0 accent-[var(--color-teal)]"
          checked={canBeGuest && isGuest}
          disabled={!canBeGuest || pending}
          onChange={(e) => setIsGuest(e.target.checked)}
        />
        <span>
          Guest (not auto-selected for new games)
          {!canBeGuest && (
            <span className="block text-xs text-[var(--color-muted)]">
              Owners can’t be guests.
            </span>
          )}
        </span>
      </label>

      {!isPrimaryMember && (
        <div className="rounded-xl border border-[var(--color-border)] p-3 space-y-2">
          <p className="text-sm font-medium">Role</p>
          <p className="text-sm text-[var(--color-muted)]">
            {isCoOwner
              ? "Co-owner — can manage members and edit/delete game results."
              : "Member — can record games and edit or delete their own game results for 15 minutes."}
          </p>
          <div className="flex flex-wrap gap-2">
            {isRegularMember && (
              <Button
                type="button"
                variant="secondary"
                disabled={pending || !member.userId || retired}
                onClick={onPromote}
              >
                Make co-owner
              </Button>
            )}
            {isCoOwner && (
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={onDemote}
              >
                Remove co-owner
              </Button>
            )}
          </div>
          {isRegularMember && !member.userId && (
            <p className="text-xs text-[var(--color-muted)]">
              They need a linked login (email invite or join link) before
              becoming a co-owner.
            </p>
          )}
        </div>
      )}

      <FormError>{error}</FormError>
      <FormSuccess className="bg-[var(--color-teal)]/10 border border-[var(--color-teal)]/30 rounded-lg px-3 py-2">
        {message && (
          <>
            {message}
            {undoable === "retire" && (
              <button
                type="button"
                onClick={onUnretire}
                disabled={pending}
                className="ml-3 min-h-11 font-semibold underline underline-offset-2"
              >
                Undo
              </button>
            )}
          </>
        )}
      </FormSuccess>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        {isRegularMember && gamesPlayed === 0 && (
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

      {isRegularMember && (
        <div className="rounded-xl border border-[var(--color-border)] p-3 space-y-2">
          <p className="text-sm font-medium">
            {retired ? "Retired" : "Retire"}
          </p>
          <p className="text-sm text-[var(--color-muted)]">
            {retired
              ? "They aren’t picked for new games. Unretire to bring them back."
              : "They stop being picked for new games. Their past results stay."}
            {member.userId && " They can still sign in and see the group."}
          </p>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={retired ? onUnretire : onRetire}
          >
            {retired ? "Unretire" : "Retire"}
          </Button>
        </div>
      )}

      {isRegularMember && (member.userId || member.email) && (
        <div className="rounded-xl border border-[var(--color-border)] p-3 space-y-2">
          <p className="text-sm font-medium">Access</p>
          <p className="text-sm text-[var(--color-muted)]">
            {member.userId
              ? "They can sign in and see this group’s games, photos and members."
              : "They can join this group with the email above."}
          </p>
          <Button type="button" variant="danger" disabled={pending} onClick={onRemoveAccess}>
            Remove access
          </Button>
        </div>
      )}

      {isRegularMember && others.length > 0 && (
        <div className="rounded-xl border border-[var(--color-border)] p-3 space-y-2">
          <Label htmlFor="edit-merge">Same person listed twice?</Label>
          <p className="text-sm text-[var(--color-muted)]">
            Move everything from {member.displayName} to another player.
          </p>
          <select
            id="edit-merge"
            value={mergeInto}
            onChange={(e) => setMergeInto(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-[var(--color-field-border)] bg-[var(--color-panel)] px-3 text-base"
          >
            <option value="">Choose who to keep</option>
            {others.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
          <Button type="button" variant="secondary" disabled={pending || !mergeInto} onClick={onMerge}>
            Merge
          </Button>
        </div>
      )}

      {isCoOwner && (
        <p className="text-xs text-[var(--color-muted)]">
          Remove co-owner status before retiring them or removing their access.
        </p>
      )}

      {isRegularMember && gamesPlayed > 0 && (
        <p className="text-xs text-[var(--color-muted)]">
          They’ve played {gamesPlayed} game{gamesPlayed === 1 ? "" : "s"}, so
          they can be retired but not removed.
        </p>
      )}
    </form>
  );
}
