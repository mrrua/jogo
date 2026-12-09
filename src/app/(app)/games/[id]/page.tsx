import Link from "next/link";
import { describeResult } from "@/lib/outcome";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { Avatar } from "@/components/ui/avatar";
import { prisma } from "@/lib/db";
import { requireGroupAccess } from "@/lib/session";
import { GAME_CHAMPION_MIN_GAMES, getGameStats } from "@/lib/stats";
import { RatingLeaderboard } from "@/components/stats/team-stats";
import { formatWinPct } from "@/lib/utils";
import {
  DeleteGameButton,
  EditGameForm,
  MergeGameForm,
} from "@/components/games/manage-game";
import { canEditGame, getGameManageInfo } from "@/lib/games";
import { GAME_CATEGORIES } from "@/lib/validations";
import { formatGameRating, getGameRatingsByMember } from "@/lib/game-ratings";

export const metadata = { title: "Game" };

export default async function GameDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ merge?: string; merged?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { group, membership, isOwner } = await requireGroupAccess();

  const game = await prisma.game.findUnique({ where: { id } });
  if (!game) notFound();

  const [stats, ratedBy, manage] = await Promise.all([
    getGameStats(group.id, game.id),
    getGameRatingsByMember(group.id, game.id),
    isOwner ? getGameManageInfo(group.id, game.id) : Promise.resolve(null),
  ]);
  const editable = canEditGame(game, group.id, isOwner);
  // A merge target picked from a link (a duplicate suggestion, or a rename that
  // clashed) may not be in the usual list, so add it to the top.
  const mergeTargets = manage?.mergeTargets ?? { suggested: [], others: [] };
  if (
    query.merge &&
    query.merge !== game.id &&
    ![...mergeTargets.suggested, ...mergeTargets.others].some(
      (g) => g.id === query.merge,
    )
  ) {
    const picked = await prisma.game.findUnique({
      where: { id: query.merge },
      select: { id: true, name: true },
    });
    if (picked) mergeTargets.suggested = [picked, ...mergeTargets.suggested];
  }
  const merged = Number(query.merged);
  // Your own rating first, then everyone else's, highest first.
  const ratedRows = [
    ...ratedBy.filter((r) => r.memberId === membership.id),
    ...ratedBy.filter((r) => r.memberId !== membership.id),
  ];
  const memberIds = stats.breakdown.map((b) => b.memberId);
  const members =
    memberIds.length === 0
      ? []
      : await prisma.member.findMany({
          where: { id: { in: memberIds } },
          select: { id: true, avatarColor: true, displayName: true },
        });
  const colorById = new Map(members.map((m) => [m.id, m.avatarColor]));
  const ratingRows = stats.gameRatings.map((r) => ({
    ...r,
    displayName: r.name,
    avatarColor: colorById.get(r.memberId) ?? "#39ff14",
  }));

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          href="/games"
          className="text-sm font-medium text-[var(--color-teal)]"
        >
          ← Games
        </Link>
        <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl tracking-tight">
          {game.name}
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {game.category}
          {game.minPlayers || game.maxPlayers
            ? ` · ${game.minPlayers ?? "?"}-${game.maxPlayers ?? "?"} players`
            : ""}
        </p>
        {game.description && (
          <p className="mt-3 text-[var(--color-ink-soft)]">{game.description}</p>
        )}
      </div>

      {merged > 0 && (
        <p className="rounded-2xl border border-[var(--color-teal)]/40 bg-[var(--color-panel)] px-4 py-3 text-sm">
          Merged {merged} play{merged === 1 ? "" : "s"} into {game.name}.
        </p>
      )}

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-4 shadow-[var(--glow-lime)]">
          <p className="text-xs font-bold uppercase tracking-wide opacity-70">
            Played
          </p>
          <p className="stat-number text-3xl mt-1">{stats.timesPlayed}</p>
        </div>
        {stats.isCoopOnly ? (
        <div className="col-span-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">Co-op record</p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl">
            <span className="text-[var(--color-teal)]">{stats.coop.wins} won</span>
            <span className="text-[var(--color-muted)]"> · </span>
            {stats.coop.played - stats.coop.wins} lost
          </p>
        </div>
        ) : (
        <div className="col-span-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">
            Top winner{stats.topWinners.length > 1 ? "s" : ""}
            {stats.coop.played > 0
              ? ` · co-op ${stats.coop.wins}–${stats.coop.played - stats.coop.wins}`
              : ""}
          </p>
          {stats.topWinners.length > 0 ? (
            <p className="mt-1 font-[family-name:var(--font-display)] text-2xl">
              {stats.topWinners.map((w) => w.name).join(" · ")}{" "}
              <span className="text-base text-[var(--color-muted)] font-sans">
                ({stats.topWinners[0]!.wins})
              </span>
            </p>
          ) : (
            <p className="mt-1 text-[var(--color-muted)]">No plays yet</p>
          )}
        </div>
        )}
      </section>

      {!stats.isCoopOnly && stats.timesPlayed > 0 && (
        <section className="neon-panel neon-panel-hot rounded-3xl p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-amber)]">
            {game.name} champion
          </p>
          {stats.ratedChampions.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-4">
              {stats.ratedChampions.map((c) => (
                <Link
                  key={c.memberId}
                  href={`/players/${c.memberId}`}
                  className="flex items-center gap-3"
                >
                  <Avatar
                    name={c.name}
                    color={colorById.get(c.memberId) ?? "#39ff14"}
                    size="lg"
                  />
                  <span>
                    <span className="block font-[family-name:var(--font-display)] text-2xl">
                      {c.name}
                    </span>
                    <span className="block text-sm text-[var(--color-amber)] font-bold">
                      {Math.round(c.rating)} rating · {c.games} games
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[var(--color-muted)]">
              The highest-rated player in {game.name} with at least{" "}
              {GAME_CHAMPION_MIN_GAMES} games takes the title. Nobody qualifies
              yet.
            </p>
          )}
        </section>
      )}

      {!stats.isCoopOnly && ratingRows.length > 0 && (
        <RatingLeaderboard
          rows={ratingRows}
          subtitle={`Ratings from ${game.name} games only. Provisional until 5 games.`}
        />
      )}

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl">
          How we rate it
        </h2>
        <p className="mt-1 mb-3 text-sm text-[var(--color-muted)]">
          Each player&apos;s own rating out of 10: the average of the plays
          they rated. Rate a play from its page in History.
        </p>
        {ratedRows.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Nobody has rated {game.name} yet.
          </p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {ratedRows.map((row) => (
              <li key={row.memberId}>
                <Link
                  href={`/players/${row.memberId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={row.name} color={row.color} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {row.name}
                        {row.memberId === membership.id && (
                          <span className="ml-2 text-xs text-[var(--color-muted)]">
                            you
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {row.count} play{row.count === 1 ? "" : "s"} rated
                      </p>
                    </div>
                  </div>
                  <span className="font-[family-name:var(--font-display)] text-2xl tabular-nums text-[var(--color-teal)]">
                    {formatGameRating(row.average)}
                    <span className="text-sm text-[var(--color-muted)]">/10</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Group standings
        </h2>
        {stats.breakdown.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Record a session of {game.name} to see standings.
          </p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.breakdown.map((row) => (
              <li key={row.memberId}>
                <Link
                  href={`/players/${row.memberId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={row.name}
                      color={colorById.get(row.memberId) ?? "#39ff14"}
                    />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{row.name}</p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {stats.isCoopOnly
                          ? `${row.played} co-op game${row.played === 1 ? "" : "s"}`
                          : `${row.wins} wins · ${formatWinPct(row.wins, row.played)}`}
                        {row.avgScore != null
                          ? ` · avg ${row.avgScore.toFixed(1)}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm tabular-nums text-[var(--color-muted)]">
                    {row.played}×
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Recent plays
        </h2>
        {stats.recent.length === 0 ? (
          <p className="text-[var(--color-muted)]">No sessions yet.</p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.recent.map((session) => {
              const result = describeResult(session.outcomeMode, session.players);
              return (
                <li key={session.id}>
                  <Link
                    href={`/history/${session.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.04]"
                  >
                    <div>
                      <p className="font-medium">
                        {format(session.playedAt, "MMM d, yyyy")}
                      </p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {session.players.length} players
                        {result ? ` · ${result}` : ""}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-[var(--color-teal)]">
                      View
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div>
        <Link
          href="/play"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
        >
          Record a play
        </Link>
      </div>

      {manage && (
        <details
          id="merge"
          open={Boolean(query.merge)}
          className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 group"
        >
          <summary className="cursor-pointer font-medium list-none flex items-center justify-between">
            Manage game
            <span className="text-[var(--color-muted)] group-open:rotate-45 transition">
              +
            </span>
          </summary>
          <div className="mt-4 space-y-6">
            {editable ? (
              <section className="space-y-3">
                <h3 className="font-semibold">Edit details</h3>
                {manage.otherGroupPlays > 0 && (
                  <p className="text-sm text-[var(--color-muted)]">
                    Other groups play this game too. Changes show for them as
                    well.
                  </p>
                )}
                <EditGameForm
                  game={{
                    id: game.id,
                    name: game.name,
                    category: game.category,
                    description: game.description,
                    minPlayers: game.minPlayers,
                    maxPlayers: game.maxPlayers,
                  }}
                  categories={GAME_CATEGORIES}
                />
              </section>
            ) : (
              <p className="text-sm text-[var(--color-muted)]">
                Another group added {game.name}, so only its owners can rename
                or edit it. You can still merge your group&apos;s plays into
                another game.
              </p>
            )}

            {manage.groupPlays > 0 && (
              <section className="space-y-3 border-t border-white/5 pt-5">
                <div>
                  <h3 className="font-semibold">Merge into another game</h3>
                  <p className="text-sm text-[var(--color-muted)]">
                    Entered the same game twice? Move this group&apos;s plays
                    onto the right one. Other groups aren&apos;t affected.
                  </p>
                </div>
                <MergeGameForm
                  key={query.merge ?? "none"}
                  game={{ id: game.id, name: game.name }}
                  groupPlays={manage.groupPlays}
                  suggested={mergeTargets.suggested}
                  others={mergeTargets.others}
                  initialTargetId={query.merge}
                />
              </section>
            )}

            {editable && manage.totalPlays === 0 && (
              <section className="border-t border-white/5 pt-5">
                <DeleteGameButton gameId={game.id} name={game.name} />
              </section>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
