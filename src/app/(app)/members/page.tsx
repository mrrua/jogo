import Link from "next/link";
import { AddMemberForm } from "@/components/family/add-member-form";
import { JoinLinkPanel } from "@/components/family/join-link-panel";
import { Avatar } from "@/components/ui/avatar";
import { prisma } from "@/lib/db";
import { getActiveInviteLink } from "@/lib/join";
import { requireFamilyAccess } from "@/lib/session";
import { memberRoleLabel, sortFamilyMembers } from "@/lib/utils";

export const metadata = { title: "Members" };

export default async function MembersPage() {
  const { family, membership, isOwner } = await requireFamilyAccess();

  const [rawMembers, activeInvite] = await Promise.all([
    prisma.familyMember.findMany({
      where: { familyId: family.id },
    }),
    isOwner ? getActiveInviteLink(family.id) : Promise.resolve(null),
  ]);
  const members = sortFamilyMembers(rawMembers, family.ownerUserId);

  return (
    <div className="space-y-10">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
          {family.name}
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Members
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Who’s on the roster for this game night group — and who can sign in to
          shared history.
        </p>
      </header>

      <section className="space-y-4">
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
                      {memberRoleLabel(member, family.ownerUserId)}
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
        <>
          <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
            <JoinLinkPanel
              initialToken={activeInvite?.token ?? null}
              initialExpiresAt={activeInvite?.expiresAt?.toISOString() ?? null}
              appOrigin={(
                process.env.NEXT_PUBLIC_APP_URL ??
                process.env.BETTER_AUTH_URL ??
                ""
              ).replace(/\/$/, "")}
            />
          </section>
          <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
            <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
              Add a member
            </h2>
            <AddMemberForm />
          </section>
        </>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          Only the group owner can add or invite members.
        </p>
      )}
    </div>
  );
}
