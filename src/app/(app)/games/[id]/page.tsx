import type { Metadata } from "next";
import Link from "next/link";
import { describeResult, winningTeamLabel } from "@/lib/outcome";
import { ResultFaces } from "@/components/ui/winner-faces";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { Avatar } from "@/components/ui/avatar";
import { prisma } from "@/lib/db";
import { requireGroupAccess, titleScope } from "@/lib/session";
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
import { after } from "next/server";
import { isBggConfigured } from "@/lib/bgg";
import { refreshBggIfStale } from "@/lib/game-bgg";
import { BggCredit, LinkGameToBgg } from "@/components/games/bgg-search";
import { UnlinkBggButton } from "@/components/games/manage-game";
import { formatGameRating, getGameRatingsByMember } from "@/lib/game-ratings";
import { ArrowLeft, ArrowOut, Plus } from "@/components/ui/icons";
import { PROVISIONAL_GAMES } from "@/lib/ratings";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const scope = await titleScope();
  if (!scope) return { title: "Game" };
  const game = await prisma.gameSession.findFirst({
    where: { gameId: id, groupId: { in: scope.groupIds } },
    select: { gameNameSnapshot: true },
  });
  return { title: game ? `${game.gameNameSnapshot} · Game` : "Game" };
}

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
  // Keep linked games' BGG data (ratings drift) fresh, without slowing the page.
  if (game.bggId) after(() => refreshBggIfStale(game));

  const range = (min: number | null, max: number | null) =>
    min && max && min !== max ? `${min}–${max}` : String(min ?? max);
  const facts = [
    game.category,
    game.minPlayers || game.maxPlayers
      ? `${range(game.minPlayers, game.maxPlayers)} players`
      : null,
    game.minPlaytime || game.maxPlaytime
      ? `${range(game.minPlaytime, game.maxPlaytime)} min`
      : null,
    game.minAge ? `ages ${game.minAge}+` : null,
    game.yearPublished ? String(game.yearPublished) : null,
    game.isCooperative ? "co-op" : null,
  ].filter(Boolean);
  const longDescription = (game.description?.length ?? 0) > 280;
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
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-teal)]"
        >
          <ArrowLeft />Games
        </Link>
        <div className="mt-4 flex items-start gap-4">
          {game.imageUrl && (
            <div className="neon-panel w-28 sm:w-36 shrink-0 rounded-2xl p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={game.imageUrl}
                alt={`${game.name} box art`}
                className="aspect-square w-full rounded-xl bg-[var(--color-sand-deep)] object-contain"
              />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
              {game.name}
            </h1>
            <p className="mt-2 text-[var(--color-muted)]">{facts.join(" · ")}</p>
            {game.bggId && (game.bggRating || game.bggWeight) && (
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                <a
                  href={`https://boardgamegeek.com/boardgame/${game.bggId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center hover:text-[var(--color-teal)]"
                >
                  {game.bggRating ? `BGG ${game.bggRating.toFixed(1)}/10` : "BGG"}
                  {game.bggWeight
                    ? ` · complexity ${game.bggWeight.toFixed(1)}/5`
                    : ""}
                  <ArrowOut />
                </a>
              </p>
            )}
          </div>
        </div>
        <Link
          href={`/play?game=${game.id}`}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-[var(--color-teal)] px-5 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
        >
          Record a game
        </Link>
        {game.description &&
          (longDescription ? (
            <details className="mt-3 text-[var(--color-ink-soft)] group">
              <summary className="cursor-pointer list-none whitespace-pre-line">
                {game.description.slice(0, 280).trimEnd()}…{" "}
                <span className="text-sm font-semibold text-[var(--color-teal)] group-open:hidden">
                  More
                </span>
              </summary>
              <p className="whitespace-pre-line">{game.description.slice(280)}</p>
            </details>
          ) : (
            <p className="mt-3 whitespace-pre-line text-[var(--color-ink-soft)]">
              {game.description}
            </p>
          ))}
        {game.bggId && <BggCredit className="mt-2" />}
      </div>

      {merged > 0 && (
        <p className="rounded-2xl border border-[var(--color-teal)]/40 bg-[var(--color-panel)] px-4 py-3 text-sm">
          Merged {merged} game{merged === 1 ? "" : "s"} into {game.name}.
        </p>
      )}

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-4 shadow-[var(--glow-lime)]">
          <p className="text-xs font-bold uppercase tracking-wide">
            Played
          </p>
          <p className="stat-number text-3xl mt-1">{stats.timesPlayed}</p>
        </div>
        {stats.isCoopOnly ? (
        <div className="col-span-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">Co-op record</p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl">
            <span className="text-[var(--color-teal)]">{stats.coop.wins} co-op {stats.coop.wins === 1 ? "win" : "wins"}</span>
            <span className="text-[var(--color-muted)]"> · </span>
            {stats.coop.played - stats.coop.wins} co-op{" "}
            {stats.coop.played - stats.coop.wins === 1 ? "loss" : "losses"}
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
            <p className="mt-1 text-[var(--color-muted)]">No games yet</p>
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
                      {Math.round(c.rating)} skill · {c.games} games
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[var(--color-muted)]">
              The highest-skill player in {game.name} with at least{" "}
              {GAME_CHAMPION_MIN_GAMES} games takes the title. Nobody qualifies
              yet.
            </p>
          )}
        </section>
      )}

      {!stats.isCoopOnly && ratingRows.length > 0 && (
        <RatingLeaderboard
          heading="h2"
          rows={ratingRows}
          subtitle={`Skill from ${game.name} games only. Still settling until ${PROVISIONAL_GAMES} games.`}
        />
      )}

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl">
          How we rate it
        </h2>
        <p className="mt-1 mb-3 text-sm text-[var(--color-muted)]">
          Each player&apos;s own rating out of 10: the average of the games
          they rated. Rate a game from its page in History.
        </p>
        {ratedRows.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Nobody has rated {game.name} yet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {ratedRows.map((row) => (
              <li key={row.memberId}>
                <Link
                  href={`/players/${row.memberId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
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
                        {row.count} game{row.count === 1 ? "" : "s"} rated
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
            Record a game of {game.name} to see standings.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.breakdown.map((row) => (
              <li key={row.memberId}>
                <Link
                  href={`/players/${row.memberId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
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
                          : `${row.wins} ${row.wins === 1 ? "win" : "wins"} · ${formatWinPct(row.wins, row.played)}`}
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
          Recent games
        </h2>
        {stats.recent.length === 0 ? (
          <p className="text-[var(--color-muted)]">No games yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.recent.map((session) => {
              const result = describeResult(session.outcomeMode, session.players);
              return (
                <li key={session.id}>
                  <Link
                    href={`/history/${session.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
                  >
                    <div>
                      <p className="font-medium">
                        {format(session.playedAt, "MMM d, yyyy")}
                      </p>
                      <p className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
                        {session.players.length} players
                        {result && (
                          <ResultFaces
                            mode={session.outcomeMode}
                            teamLabel={winningTeamLabel(session)}
                            winners={session.players
                              .filter((p) => p.isWinner)
                              .map((p) => ({
                                id: p.memberId,
                                name: p.memberNameSnapshot,
                                color: colorById.get(p.memberId) ?? "#39ff14",
                              }))}
                          />
                        )}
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

      {manage && (
        <details
          id="merge"
          open={Boolean(query.merge)}
          className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 group"
        >
          <summary className="cursor-pointer font-medium list-none flex min-h-11 items-center justify-between">
            Manage game
            <span className="text-[var(--color-muted)] group-open:rotate-45 transition">
              <Plus className="h-4 w-4" />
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
                or edit it. You can still merge your group&apos;s games into
                another game.
              </p>
            )}

            {editable && isBggConfigured() && (
              <section className="space-y-3 border-t border-[var(--color-divider)] pt-5">
                <h3 className="font-semibold">BoardGameGeek</h3>
                {game.bggId ? (
                  <div className="space-y-2">
                    <p className="text-sm text-[var(--color-muted)]">
                      Linked to{" "}
                      <a
                        href={`https://boardgamegeek.com/boardgame/${game.bggId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[var(--color-teal)]"
                      >
                        BoardGameGeek #{game.bggId}<ArrowOut />
                      </a>
                      . Player counts, play time, and box art come from there;
                      your name and edits are kept.
                    </p>
                    <UnlinkBggButton gameId={game.id} />
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-[var(--color-muted)]">
                      Link {game.name} to BoardGameGeek to add box art, play
                      time, and player counts. Your name for it stays.
                    </p>
                    <LinkGameToBgg gameId={game.id} gameName={game.name} />
                  </>
                )}
              </section>
            )}

            {manage.groupPlays > 0 && (
              <section className="space-y-3 border-t border-[var(--color-divider)] pt-5">
                <div>
                  <h3 className="font-semibold">Merge into another game</h3>
                  <p className="text-sm text-[var(--color-muted)]">
                    Entered the same game twice? Move this group&apos;s games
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
              <section className="border-t border-[var(--color-divider)] pt-5">
                <DeleteGameButton gameId={game.id} name={game.name} />
              </section>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
