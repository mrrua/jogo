import Link from "next/link";
import { cookies } from "next/headers";
import {
  AccountNameForm,
  ChangePasswordForm,
  DeleteAccountForm,
} from "@/components/settings/account-forms";
import { DeleteGroupForm } from "@/components/settings/delete-group-form";
import { CreateGroupForm } from "@/components/settings/create-group-form";
import { RatingEmailsToggle } from "@/components/settings/rating-emails-toggle";
import { getAccountDeletionImpact } from "@/lib/account";
import { isAdminEmail } from "@/lib/admin";
import { LeaveGroupButton } from "@/components/settings/leave-group-button";
import { RenameGroupForm } from "@/components/settings/rename-group-form";
import { SwitchGroupButton } from "@/components/settings/switch-group-button";
import { TransferOwnershipForm } from "@/components/settings/transfer-ownership-form";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemePicker } from "@/components/theme-picker";
import { prisma } from "@/lib/db";
import { requireGroupAccess } from "@/lib/session";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { ArrowRight, ChevronDown, Plus } from "@/components/ui/icons";

const groupOptionClass =
  "inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-ink)] [&::-webkit-details-marker]:hidden";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { session, group, membership, isPrimaryOwner } =
    await requireGroupAccess();
  const cookieStore = await cookies();
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);

  const [groups, coOwners, deletion] = await Promise.all([
    prisma.member.findMany({
      where: { userId: session.user.id },
      include: { group: true },
      orderBy: { createdAt: "asc" },
    }),
    isPrimaryOwner
      ? prisma.member.findMany({
          where: {
            groupId: group.id,
            role: "owner",
            retiredAt: null,
            AND: [
              { userId: { not: null } },
              { userId: { not: group.ownerUserId } },
            ],
          },
          orderBy: { displayName: "asc" },
          select: { id: true, displayName: true },
        })
      : Promise.resolve([]),
    getAccountDeletionImpact(session.user.id),
  ]);

  const [groupGames, otherLogins] = isPrimaryOwner
    ? await Promise.all([
        prisma.gameSession.count({ where: { groupId: group.id } }),
        prisma.member.count({
          where: {
            groupId: group.id,
            retiredAt: null,
            AND: [{ userId: { not: null } }, { userId: { not: session.user.id } }],
          },
        }),
      ])
    : [0, 0];

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
            Account
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
            Settings
          </h1>
          <p className="mt-2 text-[var(--color-muted)]">
            Signed in as {session.user.email}
          </p>
        </div>
      </header>

      <Link
        href={`/players/${membership.id}`}
        className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] px-5 py-4 hover:border-[var(--color-teal)]/50"
      >
        <span>
          <span className="block font-semibold">Your player profile</span>
          <span className="block text-sm text-[var(--color-muted)]">
            {membership.publicProfile && !membership.publicHiddenAt && membership.publicUsername
              ? `Your card is public at /u/${membership.publicUsername}`
              : "See your stats, and share your player card with a username"}
          </span>
        </span>
        <span className="font-bold text-[var(--color-teal)]"><ArrowRight className="h-4 w-4" /></span>
      </Link>

      {isAdminEmail(session.user.email) && (
        <Link
          href="/admin"
          className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--color-cyan)]/40 bg-[var(--color-panel)] px-5 py-4 hover:border-[var(--color-cyan)]"
        >
          <span>
            <span className="block font-semibold">Admin</span>
            <span className="block text-sm text-[var(--color-muted)]">
              Accounts, games and groups across all of Jogo
            </span>
          </span>
          <span className="font-bold text-[var(--color-cyan)]"><ArrowRight className="h-4 w-4" /></span>
        </Link>
      )}

      <section className="neon-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl">
            Groups
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Each group has its own scoreboard: family, friends, work, or any
            game night crew. Switch anytime.
          </p>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            <strong className="text-[var(--color-ink)]">Owner</strong> runs the
            group, can transfer ownership. <strong className="text-[var(--color-ink)]">Co-owner</strong> manages
            members and edits results. <strong className="text-[var(--color-ink)]">Member</strong> records games and
            edits their own for 15 minutes.
          </p>
        </div>

        <ul className="divide-y divide-[var(--color-divider)] rounded-2xl border border-[var(--color-border)] overflow-hidden">
          {groups.map((g) => {
            const active = g.groupId === group.id;
            const owns =
              g.role === "owner" || g.group.ownerUserId === session.user.id;
            const primary = g.group.ownerUserId === session.user.id;
            return (
              <li key={g.id} className="bg-[var(--color-panel)] px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {g.group.name}
                      {active && (
                        <span className="ml-2 text-xs font-bold uppercase tracking-wide text-[var(--color-teal)]">
                          Active
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-[var(--color-muted)]">
                      {primary
                        ? "Owner"
                        : owns
                          ? "Co-owner"
                          : "Member"}
                      {g.id === membership.id ? " · you" : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {active ? (
                      <Link
                        href="/members"
                        className="inline-flex min-h-11 items-center rounded-xl border border-[var(--color-border)] px-3 text-sm font-semibold text-[var(--color-teal)]"
                      >
                        Members
                      </Link>
                    ) : (
                      <SwitchGroupButton
                        groupId={g.groupId}
                        next="/settings"
                        className="inline-flex min-h-11 items-center rounded-xl border border-[var(--color-cyan)]/40 bg-[var(--color-panel)] px-3 text-sm font-medium hover:border-[var(--color-cyan)] disabled:opacity-50"
                      >
                        Switch
                      </SwitchGroupButton>
                    )}
                  </div>
                </div>
                {owns && (
                  <details className="group mt-2">
                    <summary className={groupOptionClass}>
                      Rename group
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                    </summary>
                    <RenameGroupForm
                      groupId={g.groupId}
                      initialName={g.group.name}
                    />
                  </details>
                )}
                {active && primary && (
                  <details className="group mt-2">
                    <summary className={groupOptionClass}>
                      Transfer ownership
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="mt-3">
                      <TransferOwnershipForm coOwners={coOwners} />
                    </div>
                  </details>
                )}
                {active && primary && (
                  <details className="group mt-2">
                    <summary className={groupOptionClass}>
                      Delete group
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="mt-3">
                      <DeleteGroupForm
                        groupName={g.group.name}
                        games={groupGames}
                        otherLogins={otherLogins}
                      />
                    </div>
                  </details>
                )}
                {active && !primary && (
                  <div className="mt-3">
                    <LeaveGroupButton groupName={g.group.name} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <details className="rounded-2xl border border-[var(--color-border)] px-4 py-1 group">
          <summary className="cursor-pointer font-medium list-none flex min-h-11 items-center justify-between">
            Create another group
            <span className="text-[var(--color-muted)] group-open:rotate-45 transition">
              <Plus className="h-4 w-4" />
            </span>
          </summary>
          <div className="mb-3 mt-3">
            <CreateGroupForm
              defaultDisplayName={membership.displayName || session.user.name}
            />
          </div>
        </details>
      </section>

      <section className="neon-panel rounded-3xl p-5 sm:p-6 space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-2xl">Help</h2>
        <p className="text-sm">
          <Link
            href="/how-it-works"
            className="inline-flex min-h-11 items-center font-semibold text-[var(--color-teal)]"
          >
            How Jogo works
          </Link>
          <span className="mx-2 text-[var(--color-muted)]">·</span>
          <Link
            href="/releases"
            className="inline-flex min-h-11 items-center font-semibold text-[var(--color-teal)]"
          >
            What’s new
          </Link>
        </p>
      </section>

      <section className="neon-panel rounded-3xl p-5 sm:p-6">
        <ThemePicker initialTheme={theme} />
      </section>

      <section className="neon-panel rounded-3xl p-5 sm:p-6 space-y-6">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl">
            Your account
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {session.user.email}
          </p>
        </div>
        <AccountNameForm initialName={session.user.name} />
        <div className="border-t border-[var(--color-divider)] pt-6">
          <RatingEmailsToggle
            initialEnabled={groups.every((g) => !g.ratingEmailsOff)}
          />
        </div>
        <div className="border-t border-[var(--color-divider)] pt-6">
          <h3 className="font-semibold mb-3">Change password</h3>
          <ChangePasswordForm email={session.user.email} />
        </div>
        <div className="border-t border-[var(--color-divider)] pt-6">
          <SignOutButton variant="secondary" />
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--color-danger)]/30 bg-[var(--color-panel)] p-5 sm:p-6 space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-danger)]">
          Delete account
        </h2>
        <DeleteAccountForm
          blocking={deletion.blocking}
          deletedGroups={deletion.deletedGroups}
        />
      </section>
    </div>
  );
}
