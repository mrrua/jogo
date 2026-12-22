"use client";

import Link from "next/link";
import { useState } from "react";
import { Choice, ChoiceGroup } from "@/components/ui/choice";
import { formatWinPct } from "@/lib/utils";

type PlayerGame = { gameId: string; name: string; played: number; wins: number };

const SHOWN = 5;

const rate = (g: PlayerGame) => g.wins / g.played;

/** Each order leaves out games played too rarely to say much. */
const SORTS = {
  played: {
    label: "Most played",
    minPlays: 1,
    compare: (a: PlayerGame, b: PlayerGame) => b.played - a.played || b.wins - a.wins,
  },
  best: {
    label: "Best win rate",
    minPlays: 2,
    compare: (a: PlayerGame, b: PlayerGame) => rate(b) - rate(a) || b.wins - a.wins,
  },
  toughest: {
    label: "Toughest",
    minPlays: 3,
    compare: (a: PlayerGame, b: PlayerGame) => rate(a) - rate(b) || b.played - a.played,
  },
};
type Sort = keyof typeof SORTS;

/** A player's games in one list, in the order you pick. */
export function PlayerGames({ games }: { games: PlayerGame[] }) {
  const [sort, setSort] = useState<Sort>("played");
  const [all, setAll] = useState(false);

  if (games.length === 0) {
    return <p className="text-[var(--color-muted)]">No games yet.</p>;
  }

  const { minPlays, compare } = SORTS[sort];
  const rows = games.filter((g) => g.played >= minPlays).sort(compare);
  const shown = all ? rows : rows.slice(0, SHOWN);

  return (
    <div className="space-y-3">
      <ChoiceGroup legend={<span className="sr-only">Sort games by</span>}>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SORTS) as Sort[]).map((key) => (
            <Choice
              key={key}
              type="radio"
              name="player-games-sort"
              tone="cyan"
              checked={sort === key}
              onChange={() => {
                setSort(key);
                setAll(false);
              }}
            >
              {SORTS[key].label}
            </Choice>
          ))}
        </div>
      </ChoiceGroup>
      {minPlays > 1 && (
        <p className="text-sm text-[var(--color-muted)]">
          Games played at least {minPlays} times.
        </p>
      )}
      {shown.length > 0 && (
        <ul className="divide-y divide-[var(--color-divider)] overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)]">
          {shown.map((game) => (
            <li key={game.gameId}>
              <Link
                href={`/games/${game.gameId}`}
                className="flex min-h-12 items-center justify-between gap-3 px-4 py-2.5 hover:bg-[var(--color-tint)]"
              >
                <span className="min-w-0 break-words font-medium">{game.name}</span>
                <span className="shrink-0 text-sm tabular-nums text-[var(--color-muted)]">
                  {game.wins} of {game.played} won ·{" "}
                  <span className="font-bold text-[var(--color-ink)]">
                    {formatWinPct(game.wins, game.played)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {rows.length > SHOWN && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="min-h-11 text-sm font-semibold text-[var(--color-teal)]"
        >
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}
