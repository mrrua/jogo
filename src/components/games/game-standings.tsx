import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Crown } from "@/components/ui/icons";
import { competitionRank, rankLabel } from "@/lib/ranking";
import { cn, formatWinPct } from "@/lib/utils";

export type GameStanding = {
  memberId: string;
  name: string;
  color: string;
  wins: number;
  played: number;
  competitive: number;
  avgScore: number | null;
  skill: number | null;
  provisional: boolean;
  ranked: boolean;
  isChampion: boolean;
};

/** Everyone who has played one game, best first, with its champion crowned. */
export function GameStandings({
  rows,
  coopOnly,
  championMinGames,
}: {
  rows: GameStanding[];
  coopOnly: boolean;
  championMinGames: number;
}) {
  const scores = rows.filter((r) => r.ranked).map((r) => Math.round(r.skill ?? 0));
  const hasChampion = rows.some((r) => r.isChampion);

  function facts(row: GameStanding) {
    const coop = row.played - row.competitive;
    return [
      row.competitive > 0 &&
        `${row.wins} of ${row.competitive} won (${formatWinPct(row.wins, row.competitive)})`,
      coop > 0 && `${coop} co-op game${coop === 1 ? "" : "s"}`,
      row.avgScore != null && `average score ${row.avgScore.toFixed(1)}`,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  return (
    <>
      {!coopOnly && (
        <p className="mb-3 text-sm text-[var(--color-muted)]">
          <Crown className="mr-1.5 inline-block h-3 w-[1.125rem]" />
          The champion has the highest Skill in this game after at least{" "}
          {championMinGames} games.{hasChampion ? "" : " Nobody qualifies yet."}
        </p>
      )}
      <ol className="divide-y divide-[var(--color-divider)] overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)]">
        {rows.map((row, index) => {
          const place = row.ranked ? competitionRank(index, scores) : null;
          return (
            <li key={row.memberId}>
              <Link
                href={`/players/${row.memberId}`}
                className="flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
              >
                {!coopOnly && (
                  <span
                    className={cn(
                      "rank-badge w-6 shrink-0 text-sm tabular-nums",
                      row.isChampion
                        ? "text-[var(--color-teal)]"
                        : "text-[var(--color-muted)]",
                    )}
                  >
                    {place ? rankLabel(place.rank, place.isTied) : ""}
                  </span>
                )}
                <Avatar name={row.name} color={row.color} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="min-w-0 break-words">{row.name}</span>
                    {row.isChampion && (
                      <>
                        <Crown className="h-3 w-[1.125rem] shrink-0" />
                        <span className="sr-only">Champion</span>
                      </>
                    )}
                  </span>
                  <span className="block text-sm text-[var(--color-muted)]">
                    {facts(row)}
                  </span>
                  {row.provisional && (
                    <span className="block text-xs text-[var(--color-muted)]">
                      Skill still settling
                    </span>
                  )}
                </span>
                {row.skill != null && (
                  <span className="shrink-0 text-right">
                    <span className="block text-lg font-bold tabular-nums">
                      {Math.round(row.skill)}
                    </span>
                    <span className="block text-xs text-[var(--color-muted)]">
                      Skill
                    </span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
