import Link from "next/link";
import { cookies } from "next/headers";
import { CreateGroupForm } from "@/components/settings/create-group-form";
import { LeaveGroupButton } from "@/components/settings/leave-group-button";
import { RenameGroupForm } from "@/components/settings/rename-group-form";
import { TransferOwnershipForm } from "@/components/settings/transfer-ownership-form";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemePicker } from "@/components/theme-picker";
import { setActiveFamilyAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { requireFamilyAccess } from "@/lib/session";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { session, family, membership, isPrimaryOwner } =
    await requireFamilyAccess();
  const cookieStore = await cookies();
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);

  const [groups, coOwners] = await Promise.all([
    prisma.familyMember.findMany({
      where: { userId: session.user.id },
      include: { family: true },
      orderBy: { createdAt: "asc" },
    }),
    isPrimaryOwner
      ? prisma.familyMember.findMany({
          where: {
            familyId: family.id,
            role: "owner",
            retiredAt: null,
            AND: [
              { userId: { not: null } },
              { userId: { not: family.ownerUserId } },
            ],
          },
          orderBy: { displayName: "asc" },
          select: { id: true, displayName: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-10">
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
        <SignOutButton />
      </header>

      <section className="neon-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl">
            Groups
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Separate scoreboards for family, work, friends, or any game night
            crew. Switch anytime — stats stay with each group.
          </p>
        </div>

        <ul className="divide-y divide-white/5 rounded-2xl border border-[var(--color-border)] overflow-hidden">
          {groups.map((g) => {
            const active = g.familyId === family.id;
            const owns =
              g.role === "owner" || g.family.ownerUserId === session.user.id;
            const primary = g.family.ownerUserId === session.user.id;
            return (
              <li key={g.id} className="bg-[var(--color-panel)] px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {g.family.name}
                      {active && (
                        <span className="ml-2 text-xs font-bold uppercase tracking-wide text-[var(--color-teal)]">
                          Active
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-[var(--color-muted)]">
                      {primary
                        ? "Primary owner"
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
                        className="inline-flex h-9 items-center rounded-xl border border-[var(--color-border)] px-3 text-sm font-semibold text-[var(--color-teal)]"
                      >
                        Members
                      </Link>
                    ) : (
                      <form action={setActiveFamilyAction.bind(null, g.familyId)}>
                        <input type="hidden" name="next" value="/settings" />
                        <Button type="submit" size="sm" variant="secondary">
                          Switch
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
                {owns && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
                      Rename group
                    </summary>
                    <RenameGroupForm
                      familyId={g.familyId}
                      initialName={g.family.name}
                    />
                  </details>
                )}
                {active && primary && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
                      Transfer primary ownership
                    </summary>
                    <div className="mt-3">
                      <TransferOwnershipForm coOwners={coOwners} />
                    </div>
                  </details>
                )}
                {active && !primary && (
                  <div className="mt-3">
                    <LeaveGroupButton groupName={g.family.name} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <details className="rounded-2xl border border-[var(--color-border)] p-4 group">
          <summary className="cursor-pointer font-medium list-none flex items-center justify-between">
            Create another group
            <span className="text-[var(--color-muted)] group-open:rotate-45 transition">
              +
            </span>
          </summary>
          <div className="mt-4">
            <CreateGroupForm
              defaultDisplayName={membership.displayName || session.user.name}
            />
          </div>
        </details>
      </section>

      <section className="neon-panel rounded-3xl p-5 sm:p-6">
        <ThemePicker initialTheme={theme} />
      </section>
    </div>
  );
}
