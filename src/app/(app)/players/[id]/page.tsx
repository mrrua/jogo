import { prisma } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { EditMemberForm } from "@/components/members/edit-member-form";
import { Avatar } from "@/components/ui/avatar";
import { FormDots } from "@/components/players/form-dots";
import { HeadToHeadList } from "@/components/players/head-to-head-list";
import { ShareCardPanel } from "@/components/players/share-card-panel";
import { cookies } from "next/headers";
import { getMemberAchievements } from "@/lib/achievements";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { requireGroupAccess, titleScope } from "@/lib/session";
import { getHeadToHead, getPlayerStats } from "@/lib/stats";
import { formatGameRating, getMemberFavouriteGames } from "@/lib/game-ratings";
import { Sparkline } from "@/components/stats/sparkline";
import {
  PROVISIONAL_GAMES,
  SKILL_EXPLAINER,
  formatRatingDelta,
} from "@/lib/ratings";
import { cn, formatWinPct } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const scope = await titleScope();
  if (!scope) return { title: "Player" };
  const member = await prisma.member.findFirst({
    where: { id, groupId: { in: scope.groupIds } },
    select: { displayName: true },
  });
  return { title: member ? `${member.displayName} · Player` : "Player" };
}

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { group, membership, isOwner } = await requireGroupAccess();
  const stats = await getPlayerStats(id);

  if (!stats || stats.member.groupId !== group.id) notFound();

  const retired = Boolean(stats.member.retiredAt);
  const isPrimaryMember = stats.member.userId === group.ownerUserId;
  const viewingSelf = membership.id === stats.member.id;
  const includeGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );
  const [achievements, h2hRows, favourites] = await Promise.all([
    getMemberAchievements(stats.member.id),
    // Everyone this player has faced, from their side of the table.
    getHeadToHead(group.id, stats.member.id, { includeGuests }),
    getMemberFavouriteGames(stats.member.id),
  ]);
  // Viewer always sees their own row, even when they're a guest.
  const h2hAll =
    !viewingSelf && !h2hRows.some((r) => r.memberId === membership.id)
      ? [
          ...h2hRows,
          ...(await getHeadToHead(group.id, stats.member.id, {
            includeGuests: true,
            againstMemberId: membership.id,
          })),
        ]
      : h2hRows;
  const rival = h2hRows[0] ?? null;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          href="/members"
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-teal)]"
        >
          ← Members
        </Link>
        <div className="mt-4 flex items-center gap-4">
          <Avatar
            name={stats.member.displayName}
            color={stats.member.avatarColor}
            size="lg"
          />
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
              {stats.member.displayName}
            </h1>
            <p className="text-[var(--color-muted)]">
              {stats.wins} {stats.wins === 1 ? "win" : "wins"} · {formatWinPct(stats.wins, stats.played)} ·{" "}
              {stats.played} {stats.played === 1 ? "game" : "games"}
              {stats.currentStreak >= 2
                ? ` · ${stats.currentStreak}-game streak`
                : ""}
              {retired ? " · retired" : ""}
              {stats.member.isGuest ? " · guest" : ""}
            </p>
            {stats.form.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--color-muted)]">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span>
                    Last {stats.form.length}{" "}
                    <span className="text-xs">(latest on the right)</span>
                  </span>
                  <FormDots results={stats.form} />
                </span>
                {rival && (
                  <span>
                    Top rival:{" "}
                    <Link
                      href={`/players/${rival.memberId}`}
                      className="font-semibold text-[var(--color-ink)] hover:text-[var(--color-teal)]"
                    >
                      {rival.displayName}
                    </Link>{" "}
                    <span className="tabular-nums">
                      {rival.yourWins}–{rival.theirWins}
                    </span>
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      </div>

      {isOwner && (
        <details className="group rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-[family-name:var(--font-display)] text-2xl [&::-webkit-details-marker]:hidden">
            Edit member
            <span className="rounded-xl border border-[var(--color-teal)]/50 px-4 py-2 font-sans text-sm font-semibold text-[var(--color-teal)] group-open:hidden">
              Edit
            </span>
          </summary>
          <div className="mt-4">
          <EditMemberForm
            member={{
              id: stats.member.id,
              displayName: stats.member.displayName,
              email: stats.member.email,
              avatarColor: stats.member.avatarColor,
              role: stats.member.role,
              userId: stats.member.userId,
              retiredAt: stats.member.retiredAt,
              isGuest: stats.member.isGuest,
            }}
            gamesPlayed={stats.played}
            canEditEmail={!isPrimaryMember && stats.member.role !== "owner"}
            isPrimaryMember={isPrimaryMember}
          />
          </div>
        </details>
      )}

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[var(--color-teal)]/40 bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">
            Skill{stats.rating?.provisional ? " · settling" : ""}
          </p>
          <p className="stat-number text-3xl mt-1 text-[var(--color-teal)]">
            {stats.rating ? Math.round(stats.rating.rating) : "—"}
          </p>
          {stats.rating && (
            <p className="text-xs text-[var(--color-muted)] mt-0.5">
              Peak {Math.round(stats.rating.peak)}
            </p>
          )}
        </div>
        <div className="rounded-2xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-4 shadow-[var(--glow-lime)]">
          <p className="text-xs font-bold uppercase tracking-wide">Wins</p>
          <p className="stat-number text-3xl mt-1">{stats.wins}</p>
        </div>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">Win %</p>
          <p className="stat-number text-3xl mt-1">
            {formatWinPct(stats.wins, stats.played)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">Played</p>
          <p className="stat-number text-3xl mt-1">{stats.played}</p>
        </div>
      </section>

      {(stats.ratingHistory.length >= 2 || stats.coop.played > 0) && (
        <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 space-y-3">
          {stats.ratingHistory.length >= 2 && (
            <div>
              <p className="text-sm text-[var(--color-muted)] mb-1">
                {SKILL_EXPLAINER}
              </p>
              <p className="text-sm text-[var(--color-muted)] mb-2">
                Skill over {stats.ratingHistory.length} competitive games
                {stats.rating?.provisional
                  ? ` (settles after ${PROVISIONAL_GAMES})`
                  : ""}
              </p>
              <Sparkline
                values={stats.ratingHistory}
                label={`${stats.member.displayName}'s skill history`}
              />
            </div>
          )}
          {stats.coop.played > 0 && (
            <p className="text-sm">
              <span className="text-[var(--color-muted)]">Co-op: </span>
              <span className="font-bold text-[var(--color-teal)]">
                {stats.coop.wins} {stats.coop.wins === 1 ? "co-op win" : "co-op wins"}
              </span>
              <span className="text-[var(--color-muted)]">
                {" "}
                · {stats.coop.played - stats.coop.wins}{" "}
                {stats.coop.played - stats.coop.wins === 1
                  ? "co-op loss"
                  : "co-op losses"}{" "}
                (not counted in wins above)
              </span>
            </p>
          )}
        </section>
      )}

      {viewingSelf && stats.member.userId && !retired && stats.member.publicHiddenAt && (
        <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <h2 className="font-[family-name:var(--font-display)] text-2xl">Your player card</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            A Jogo admin took your public card down, so it can&apos;t be shared for now. Your
            stats and games here aren&apos;t affected.
          </p>
        </section>
      )}

      {viewingSelf && stats.member.userId && !retired && !stats.member.publicHiddenAt && (
        <ShareCardPanel
          origin={(
            process.env.NEXT_PUBLIC_APP_URL ??
            process.env.BETTER_AUTH_URL ??
            ""
          ).replace(/\/$/, "")}
          initial={{
            memberId: stats.member.id,
            enabled: stats.member.publicProfile,
            username: stats.member.publicUsername ?? "",
            showSkill: stats.member.publicShowSkill,
            showWinRate: stats.member.publicShowWinRate,
            showFavourites: stats.member.publicShowFavourites,
            showRival: stats.member.publicShowRival,
            showAchievements: stats.member.publicShowAchievements,
          }}
        />
      )}

      {h2hAll.length > 0 && (
        <section>
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-1">
            Head to head
          </h2>
          <p className="mb-3 text-sm text-[var(--color-muted)]">
            {stats.member.displayName}&apos;s wins first, in head-to-head games they
            both played. Teammates don&apos;t count.
          </p>
          <HeadToHeadList
            name={stats.member.displayName}
            rows={h2hAll}
            viewerMemberId={membership.id}
          />
        </section>
      )}

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Achievements
        </h2>
        {achievements.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            No achievements unlocked yet.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {achievements.map((a) => (
              <li
                key={a.id}
                className="rounded-2xl neon-panel px-4 py-3"
              >
                <p className="font-semibold text-[var(--color-amber)]">
                  {a.rule?.title ?? a.ruleId}
                </p>
                <p className="text-sm text-[var(--color-muted)]">
                  {a.rule?.description}
                </p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  {format(a.unlockedAt, "MMM d, yyyy")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {favourites.length > 0 && (
        <section>
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
            Favourite games
          </h2>
          <ul className="space-y-2">
            {favourites.slice(0, 5).map((game) => (
              <li key={game.gameId}>
                <Link
                  href={`/games/${game.gameId}`}
                  className="flex justify-between rounded-xl bg-[var(--color-panel)] border border-[var(--color-border)] px-4 py-3 hover:border-[var(--color-teal)]/50"
                >
                  <span className="font-medium">{game.name}</span>
                  <span className="text-sm text-[var(--color-muted)]">
                    <span className="font-bold text-[var(--color-teal)]">
                      {formatGameRating(game.average)}/10
                    </span>
                    {` · ${game.count} rated`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Most played
        </h2>
        {stats.mostFrequent.length === 0 ? (
          <p className="text-[var(--color-muted)]">No games yet.</p>
        ) : (
          <ul className="space-y-2">
            {stats.mostFrequent.map((game) => (
              <li key={game.gameId}>
                <Link
                  href={`/games/${game.gameId}`}
                  className="flex justify-between rounded-xl bg-[var(--color-panel)] border border-[var(--color-border)] px-4 py-3 hover:border-[var(--color-teal)]/50"
                >
                  <span className="font-medium">{game.name}</span>
                  <span className="text-sm text-[var(--color-muted)]">
                    {game.wins}/{game.played} wins
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Best games
        </h2>
        {stats.bestGames.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Needs at least 2 games of one title to rank.
          </p>
        ) : (
          <ul className="space-y-2">
            {stats.bestGames.map((game) => (
              <li key={game.gameId}>
                <Link
                  href={`/games/${game.gameId}`}
                  className="flex justify-between rounded-xl bg-[var(--color-panel)] border border-[var(--color-border)] px-4 py-3 hover:border-[var(--color-teal)]/50"
                >
                  <span className="font-medium">{game.name}</span>
                  <span className="text-sm text-[var(--color-muted)]">
                    {formatWinPct(game.wins, game.played)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {stats.worstGames.length > 0 && (
        <section>
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
            Toughest games
          </h2>
          <ul className="space-y-2">
            {stats.worstGames.map((game) => (
              <li key={game.gameId}>
                <Link
                  href={`/games/${game.gameId}`}
                  className="flex justify-between rounded-xl bg-[var(--color-panel)] border border-[var(--color-border)] px-4 py-3 hover:border-[var(--color-teal)]/50"
                >
                  <span className="font-medium">{game.name}</span>
                  <span className="text-sm text-[var(--color-muted)]">
                    {formatWinPct(game.wins, game.played)} · {game.wins}/{game.played} wins
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Recent results
        </h2>
        {stats.recent.length === 0 ? (
          <p className="text-[var(--color-muted)]">No results yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.recent.map((row) => (
              <li key={row.sessionId}>
                <Link
                  href={`/history/${row.sessionId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
                >
                  <div>
                    <p className="font-medium">{row.gameName}</p>
                    <p className="text-sm text-[var(--color-muted)]">
                      {format(row.playedAt, "MMM d, yyyy")}
                      {row.score != null ? ` · score ${row.score}` : ""}
                    </p>
                  </div>
                  <span className="flex items-center gap-3 shrink-0">
                    {row.ratingDelta != null && (
                      <span className="text-xs tabular-nums text-[var(--color-muted)]">
                        {formatRatingDelta(row.ratingDelta)}
                      </span>
                    )}
                    <span
                      className={cn(
                        "text-sm font-medium",
                        row.isWinner
                          ? "text-[var(--color-teal)]"
                          : "text-[var(--color-muted)]",
                      )}
                    >
                      {row.outcomeMode === "coop"
                        ? row.isWinner
                          ? "Co-op win"
                          : "Co-op loss"
                        : row.isWinner
                          ? "Won"
                          : "Lost"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
