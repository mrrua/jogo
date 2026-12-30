import Link from "next/link";
import { Fragment } from "react";
import { format } from "date-fns";
import { formatGameRating } from "@/lib/game-rating-math";
import type { GameSummary } from "@/lib/stats";
import { Crown, Play } from "@/components/ui/icons";
import { Faces, namesShort } from "@/components/ui/winner-faces";

type CardGame = {
  id: string;
  name: string;
  category: string;
  thumbnailUrl: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  minPlaytime: number | null;
  maxPlaytime: number | null;
  yearPublished: number | null;
  isCooperative: boolean | null;
  bggRating: number | null;
};

function range(min: number | null, max: number | null) {
  return min && max && min !== max ? `${min}–${max}` : String(min ?? max);
}

/**
 * Full-width row for the Games list. Cards are the same height on wider
 * screens; on phones they grow so the facts are never cut off.
 */
export function GameCard({
  game,
  summary,
  myRating,
  colors,
}: {
  game: CardGame;
  summary: GameSummary | null;
  myRating: number | null;
  /** Avatar color by member id. */
  colors: Map<string, string>;
}) {
  const facts = [
    game.category,
    game.minPlayers || game.maxPlayers
      ? `${range(game.minPlayers, game.maxPlayers)} ${(game.maxPlayers || game.minPlayers) === 1 ? "player" : "players"}`
      : null,
    game.minPlaytime || game.maxPlaytime
      ? `${range(game.minPlaytime, game.maxPlaytime)} min`
      : null,
    game.isCooperative ? "co-op" : null,
  ].filter((fact) => fact != null);

  const played = summary?.timesPlayed ?? 0;
  const winners = summary?.topWinners ?? [];
  const face = (p: { memberId: string; name: string }) => ({
    id: p.memberId,
    name: p.name,
    color: colors.get(p.memberId) ?? "#39ff14",
  });
  return (
    <div className="relative flex min-h-28 items-center gap-3 sm:gap-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-3 pr-3 transition hover:border-[var(--color-teal)]/50">
      <div className="flex h-16 w-16 shrink-0 sm:h-[5.5rem] sm:w-[5.5rem] items-center justify-center overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-sand-deep)]">
        {game.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.thumbnailUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-[family-name:var(--font-display)] text-3xl text-[var(--color-muted)]">
            {game.name.slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <h2 className="line-clamp-2 break-words text-lg font-semibold leading-snug">
          {/* The whole card opens the game; the Play button sits above it. */}
          <Link href={`/games/${game.id}`} className="after:absolute after:inset-0 after:rounded-3xl">
            {game.name}
          </Link>
        </h2>
        <p className="text-sm text-[var(--color-teal)] sm:truncate">
          {/* Phones have no stats column, so the count joins this line. */}
          {played > 0 && <span className="sm:hidden">{played}&nbsp;played · </span>}
          {/* Lines break between facts, not inside one. */}
          {facts.map((fact, i) => (
            <Fragment key={fact}>
              {i > 0 && " · "}
              <span className="whitespace-nowrap">{fact}</span>
            </Fragment>
          ))}
          {game.yearPublished && (
            <span className="hidden sm:inline"> · {game.yearPublished}</span>
          )}
        </p>
        {played === 0 ? (
          <p className="truncate text-sm text-[var(--color-muted)]">Not played yet</p>
        ) : (
          <div className="flex h-6 items-center gap-3 overflow-hidden text-xs text-[var(--color-muted)]">
            {winners.length > 0 ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Crown className="h-3 w-[1.125rem]" />
                <Faces people={winners.map(face)} max={3} label="Top winner" />
                <span className="truncate">
                  <span aria-hidden className="font-medium text-[var(--color-ink-soft)]">
                    {namesShort(winners)}
                  </span>
                  <span className="tabular-nums">
                    {" · "}
                    {winners[0]!.wins} win{winners[0]!.wins === 1 ? "" : "s"}
                  </span>
                </span>
              </span>
            ) : (
              <span className="shrink-0">No winner yet</span>
            )}
            {(summary?.players.length ?? 0) > 0 && (
              <span className="hidden min-w-0 items-center gap-1.5 border-l border-[var(--color-border)] pl-3 sm:inline-flex">
                <span className="hidden sm:inline">Played by</span>
                <Faces
                  people={summary!.players.map(face)}
                  max={5}
                  label="Played by"
                />
              </span>
            )}
          </div>
        )}
      </div>

      <div className="hidden sm:flex w-28 shrink-0 flex-col items-end gap-1 text-right text-sm">
        <span className="font-[family-name:var(--font-display)] text-2xl tabular-nums">
          {played}
          <span className="ml-1 text-xs font-sans text-[var(--color-muted)]">played</span>
        </span>
        {summary?.lastPlayedAt && (
          <span className="text-xs text-[var(--color-muted)]">
            last {format(summary.lastPlayedAt, "MMM d")}
          </span>
        )}
        {myRating != null && (
          <span className="text-xs text-[var(--color-teal)]">
            you: {formatGameRating(myRating)}/10
          </span>
        )}
      </div>
      <Link
        href={`/play?game=${game.id}`}
        aria-label={`Play ${game.name}`}
        className="relative z-10 inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-teal)] text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)] hover:brightness-110 sm:w-auto sm:px-3"
      >
        <Play className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Play</span>
      </Link>
    </div>
  );
}

/** Dense one-line row for the List layout. */
export function GameRow({
  game,
  summary,
  myRating,
}: {
  game: CardGame;
  summary: GameSummary | null;
  myRating: number | null;
}) {
  const players =
    game.minPlayers || game.maxPlayers ? range(game.minPlayers, game.maxPlayers) : "—";
  const time =
    game.minPlaytime || game.maxPlaytime
      ? `${range(game.minPlaytime, game.maxPlaytime)}m`
      : "—";
  return (
    <div className="relative flex min-h-12 items-center gap-3 px-4 py-1 text-sm hover:bg-[var(--color-tint)]">
      <h2 className="contents">
      <Link
        href={`/games/${game.id}`}
        className="line-clamp-2 min-w-0 flex-1 break-words font-medium after:absolute after:inset-0"
      >
        {game.name}
        {game.isCooperative && (
          <span className="ml-2 text-xs text-[var(--color-muted)]">co-op</span>
        )}
      </Link>
      </h2>
      <span className="w-12 shrink-0 text-right tabular-nums text-[var(--color-muted)]">
        {players}
      </span>
      <span className="hidden sm:block w-16 shrink-0 text-right tabular-nums text-[var(--color-muted)]">
        {time}
      </span>
      <span className="hidden sm:block w-14 shrink-0 text-right tabular-nums text-[var(--color-teal)]">
        {myRating != null ? formatGameRating(myRating) : ""}
      </span>
      <span className="w-10 shrink-0 text-right tabular-nums">
        {summary?.timesPlayed ?? 0}
      </span>
      <Link
        href={`/play?game=${game.id}`}
        aria-label={`Play ${game.name}`}
        className="relative z-10 -mr-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--color-teal)] hover:bg-[var(--color-teal)]/10"
      >
        <Play className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

export function GameRowHeader() {
  return (
    <div className="flex h-9 items-center gap-3 px-4 text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
      <span className="flex-1">Game</span>
      <span className="w-12 text-right">Players</span>
      <span className="hidden sm:block w-16 text-right">Time</span>
      <span className="hidden sm:block w-14 text-right">You</span>
      <span className="w-10 text-right">Plays</span>
      <span className="-mr-3 w-11" aria-hidden />
    </div>
  );
}
