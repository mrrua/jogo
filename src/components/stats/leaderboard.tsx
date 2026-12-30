import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { competitionRank, rankLabel } from "@/lib/ranking";
import { count, formatWinPct } from "@/lib/utils";
import type { GameStreak, MemberStats } from "@/lib/stats";

type Metric = "wins" | "winPct" | "played" | "streak";

export function Leaderboard({
  title,
  subtitle,
  rows,
  metric,
  accent = "lime",
  useCompetitionRanks = false,
}: {
  title: string;
  subtitle?: string;
  rows: MemberStats[];
  metric: Metric;
  accent?: "lime" | "pink" | "cyan";
  useCompetitionRanks?: boolean;
}) {
  const accentClass =
    accent === "pink"
      ? "text-[var(--color-amber)]"
      : accent === "cyan"
        ? "text-[var(--color-cyan)]"
        : "text-[var(--color-teal)]";

  const scores = rows.map((row) => {
    if (metric === "wins") return row.wins;
    if (metric === "winPct") return row.winPct;
    if (metric === "played") return row.played;
    return row.currentStreak;
  });

  return (
    <section className="neon-panel rounded-3xl p-5">
      <div className="mb-4">
        <h3
          className={`font-[family-name:var(--font-display)] text-xl ${accentClass}`}
        >
          {title}
        </h3>
        {subtitle && (
          <p className="text-sm text-[var(--color-muted)] mt-0.5">{subtitle}</p>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">
          No rankings yet — keep playing.
        </p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row, index) => {
            const { rank, isTieContinuation, isTied } = useCompetitionRanks
              ? competitionRank(index, scores)
              : { rank: index + 1, isTieContinuation: false, isTied: false };
            return (
              <li key={row.memberId}>
                <Link
                  href={`/players/${row.memberId}`}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--color-tint)] transition"
                >
                  <span
                    className={`rank-badge w-6 text-sm tabular-nums ${
                      rank === 1 && !isTieContinuation
                        ? accentClass
                        : "text-[var(--color-muted)]"
                    }`}
                  >
                    {rankLabel(rank, isTied)}
                  </span>
                  <Avatar
                    name={row.displayName}
                    color={row.avatarColor}
                    size="sm"
                  />
                  <span className="flex-1 font-semibold truncate">
                    {row.displayName}
                  </span>
                  <span
                    className={`text-sm tabular-nums font-bold ${accentClass}`}
                  >
                    {metric === "wins" && count(row.wins, "win")}
                    {metric === "winPct" &&
                      `${formatWinPct(row.wins, row.played)}`}
                    {metric === "played" && count(row.played, "game")}
                    {metric === "streak" && `${row.currentStreak} streak`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function GameStreakLeaderboard({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle?: string;
  rows: GameStreak[];
}) {
  return (
    <section id="streaks" className="neon-panel scroll-mt-20 rounded-3xl p-5">
      <div className="mb-4">
        <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--color-amber)]">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-[var(--color-muted)] mt-0.5">{subtitle}</p>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">
          No active game streaks yet.
        </p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row, index) => (
            <li key={`${row.memberId}-${row.gameId}`}>
              <Link
                href={`/players/${row.memberId}`}
                className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--color-tint)] transition"
              >
                <span
                  className={`rank-badge w-6 text-sm tabular-nums ${
                    index === 0
                      ? "text-[var(--color-amber)]"
                      : "text-[var(--color-muted)]"
                  }`}
                >
                  #{index + 1}
                </span>
                <Avatar
                  name={row.displayName}
                  color={row.avatarColor}
                  size="sm"
                />
                <span className="flex-1 min-w-0">
                  <span className="block break-words font-semibold">
                    {row.displayName}
                  </span>
                  <span className="block break-words text-xs text-[var(--color-muted)]">
                    {row.gameName}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-bold tabular-nums text-[var(--color-amber)]">
                  {row.streak} in a row
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
