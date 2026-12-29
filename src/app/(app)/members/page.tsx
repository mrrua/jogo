import type { Member } from "@/generated/prisma/client";
import { AddMemberForm } from "@/components/members/add-member-form";
import { CardReportsPanel } from "@/components/members/card-reports-panel";
import { JoinLinkPanel } from "@/components/members/join-link-panel";
import { MemberCard } from "@/components/members/member-card";
import { MemberSortSelect } from "@/components/members/member-sort";
import { getMemberFavouriteGames } from "@/lib/game-ratings";
import { parseMemberSort, sortMemberCards } from "@/lib/member-list";
import { getMemberCardStats, type MemberCardStats } from "@/lib/stats";
import { prisma } from "@/lib/db";
import { getActiveInviteLink } from "@/lib/join";
import { requireGroupAccess } from "@/lib/session";
import { memberRoleLabel, sortMembers } from "@/lib/utils";
import { Plus } from "@/components/ui/icons";

export const metadata = { title: "Members" };

function MemberList({
  members,
  ownerUserId,
  currentMemberId,
  isOwner,
  stats,
  favourites,
}: {
  members: Member[];
  ownerUserId: string;
  currentMemberId: string;
  isOwner: boolean;
  stats: Map<string, MemberCardStats>;
  favourites: Map<string, { name: string; average: number } | null>;
}) {
  return (
    <ul className="space-y-3">
      {members.map((member) => (
        <li key={member.id}>
          <MemberCard
            member={member}
            stats={stats.get(member.id)}
            favourite={favourites.get(member.id) ?? null}
            roleLabel={memberRoleLabel(member, ownerUserId)}
            isYou={member.id === currentMemberId}
            showAccountInfo={isOwner}
          />
        </li>
      ))}
    </ul>
  );
}

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>;
}) {
  const { group, membership, isOwner } = await requireGroupAccess();
  const sort = parseMemberSort((await searchParams).sort);

  const [rawMembers, activeInvite, stats, openReports] = await Promise.all([
    prisma.member.findMany({
      where: { groupId: group.id },
    }),
    isOwner ? getActiveInviteLink(group.id) : Promise.resolve(null),
    getMemberCardStats(group.id),
    isOwner
      ? prisma.playerCardReport.findMany({
          where: { reviewedAt: null, member: { groupId: group.id } },
          include: {
            member: { select: { displayName: true, publicUsername: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        })
      : Promise.resolve([]),
  ]);
  const favourites = new Map(
    await Promise.all(
      rawMembers.map(async (m) => {
        const top = (await getMemberFavouriteGames(m.id))[0];
        return [m.id, top ? { name: top.name, average: top.average } : null] as const;
      }),
    ),
  );
  const members = sortMemberCards(
    sortMembers(rawMembers, group.ownerUserId),
    sort,
    (id) => stats.get(id),
  );
  const regularMembers = members.filter((m) => !m.isGuest);
  const usedColors = rawMembers.map((m) => m.avatarColor);
  const guests = members.filter((m) => m.isGuest);

  return (
    <div className="space-y-10">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
          {group.name}
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Members
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Who’s on the roster for this game night group, and who can sign in to
          shared history.
        </p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <MemberSortSelect value={sort} />
          {isOwner && (
            <a
              href="#add"
              className="inline-flex min-h-11 items-center rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
            >
              <Plus />
              Add or invite
            </a>
          )}
        </div>
      </header>

      {isOwner && (
        <CardReportsPanel
          reports={openReports.map((r) => ({
            id: r.id,
            memberId: r.memberId,
            memberName: r.member.displayName,
            username: r.member.publicUsername,
            reason: r.reason,
            details: r.details,
            createdAt: r.createdAt.toISOString(),
          }))}
        />
      )}

      <section className="space-y-4">
        <MemberList
          members={regularMembers}
          ownerUserId={group.ownerUserId}
          currentMemberId={membership.id}
          isOwner={isOwner}
          stats={stats}
          favourites={favourites}
        />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-cyan)]">
            Guests
          </h2>
          <p className="text-sm text-[var(--color-muted)]">
            Occasional players — not auto-selected for new games and hidden
            from stats unless you include them.
          </p>
        </div>
        {guests.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-[var(--color-border)] px-4 py-6 text-sm text-[var(--color-muted)]">
            No guests yet.
            {isOwner ? " Add one below for friends who drop in." : ""}
          </p>
        ) : (
          <MemberList
            members={guests}
            ownerUserId={group.ownerUserId}
            currentMemberId={membership.id}
            isOwner={isOwner}
            stats={stats}
            favourites={favourites}
          />
        )}
      </section>

      {isOwner ? (
        <>
          <section
            id="add"
            tabIndex={-1}
            className="scroll-mt-20 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 outline-none"
          >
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
            <AddMemberForm usedColors={usedColors} />
          </section>
          <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
            <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
              Add a guest
            </h2>
            <AddMemberForm isGuest usedColors={usedColors} />
          </section>
        </>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          Owners and co-owners can add or invite members.
        </p>
      )}
    </div>
  );
}
