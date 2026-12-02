import Link from "next/link";
import { AddMemberForm } from "@/components/family/add-member-form";
import { SignOutButton } from "@/components/sign-out-button";
import { Avatar } from "@/components/ui/avatar";
import { setActiveFamilyAction } from "@/lib/actions";
import { prisma } from "@/lib/db";
import { requireFamilyAccess } from "@/lib/session";
import { sortFamilyMembers } from "@/lib/utils";

export const metadata = { title: "Family" };

export default async function FamilyPage() {
  const { family, membership, isOwner, session } = await requireFamilyAccess();

  const [rawMembers, allMemberships] = await Promise.all([
    prisma.familyMember.findMany({
      where: { familyId: family.id },
    }),
    prisma.familyMember.findMany({
      where: { userId: session.user.id },
      include: { family: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const members = sortFamilyMembers(rawMembers);

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
            {family.name}
          </h1>
          <p className="mt-2 text-[var(--color-muted)]">
            Manage who’s in the family and who can sign in to see shared history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/settings"
            className="inline-flex h-10 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-3 text-sm font-semibold"
          >
            Settings
          </Link>
          <SignOutButton />
        </div>
      </header>

      {allMemberships.length > 1 && (
        <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <h2 className="font-medium mb-3">Switch family</h2>
          <div className="flex flex-wrap gap-2">
            {allMemberships.map((m) => (
              <form key={m.id} action={setActiveFamilyAction.bind(null, m.familyId)}>
                <button
                  type="submit"
                  className={`rounded-full px-3 py-1.5 text-sm border ${
                    m.familyId === family.id
                      ? "bg-[var(--color-teal)] text-[var(--color-on-primary)] border-[var(--color-teal)]"
                      : "bg-[var(--color-panel)] border-[var(--color-border)]"
                  }`}
                >
                  {m.family.name}
                </button>
              </form>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-2xl">
          Members
        </h2>
        <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
          {members.map((member) => {
            const retired = Boolean(member.retiredAt);
            return (
              <li
                key={member.id}
                className={`flex items-center justify-between gap-3 px-4 py-3.5 ${
                  retired ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={member.displayName} color={member.avatarColor} />
                  <div className="min-w-0">
                    <Link
                      href={`/players/${member.id}`}
                      className="font-medium hover:text-[var(--color-teal)]"
                    >
                      {member.displayName}
                    </Link>
                    <p className="text-sm text-[var(--color-muted)] truncate">
                      {member.role === "owner" ? "Owner" : "Member"}
                      {retired ? " · retired" : ""}
                      {member.email ? ` · ${member.email}` : " · no login email"}
                      {member.userId
                        ? " · linked"
                        : member.email
                          ? " · pending invite"
                          : ""}
                      {member.id === membership.id ? " · you" : ""}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/players/${member.id}`}
                  className="shrink-0 text-sm font-medium text-[var(--color-teal)]"
                >
                  {isOwner ? "Edit" : "View"}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {isOwner ? (
        <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
            Add a member
          </h2>
          <AddMemberForm />
        </section>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          Only the family owner can add or invite members.
        </p>
      )}
    </div>
  );
}
