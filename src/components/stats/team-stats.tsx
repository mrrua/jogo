import Link from "next/link";
import { SkillHelpLink } from "@/components/stats/skill-help-link";
import { Avatar } from "@/components/ui/avatar";
import { competitionRank, rankLabel } from "@/lib/ranking";
import {
  formatRatingDelta,
  type TeamAndCoopStats,
  type TeamLineupStat,
} from "@/lib/ratings";
import type { RatedMember } from "@/lib/stats";
import { cn, formatWinPct } from "@/lib/utils";

export type People = Map<string, { name: string; color: string }>;

export function RatingLeaderboard({
  rows,
  limit,
  subtitle,
}: {
  rows: RatedMember[];
  limit?: number;
  subtitle: string;
}) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const scores = shown.map((r) => Math.round(r.rating));
  return (
    <section className="neon-panel rounded-3xl p-5">
      <div className="mb-4">
        <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--color-teal)]">
          Skill
        </h2>
        <p className="text-sm text-[var(--color-muted)] mt-0.5">{subtitle}</p>
        <p className="text-sm text-[var(--color-muted)]">
          + and − show the change from their last game. <SkillHelpLink />
        </p>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">
          Skill scores appear after the first competitive game.
        </p>
      ) : (
        <ol className="space-y-2">
          {shown.map((row, index) => {
            const { rank, isTieContinuation, isTied } = competitionRank(index, scores);
            const delta = Math.round(row.lastDelta);
            return (
              <li key={row.memberId}>
                <Link
                  href={`/players/${row.memberId}`}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--color-tint)] transition"
                >
                  <span
                    className={cn(
                      "rank-badge w-6 text-sm tabular-nums",
                      rank === 1 && !isTieContinuation
                        ? "text-[var(--color-teal)]"
                        : "text-[var(--color-muted)]",
                    )}
                  >
                    {rankLabel(rank, isTied)}
                  </span>
                  <Avatar name={row.displayName} color={row.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1 font-semibold">
                    <span className="block break-words">{row.displayName}</span>
                    {row.provisional && (
                      <span
                        className="block text-xs font-normal text-[var(--color-muted)]"
                      >
                        still settling
                      </span>
                    )}
                  </span>
                  {/* The change goes under the score on phones, to leave room for names. */}
                  <span className="flex shrink-0 flex-col-reverse items-end sm:flex-row sm:items-center sm:gap-3">
                    <span
                      className={cn(
                        "text-right text-xs tabular-nums sm:w-10",
                        delta > 0
                          ? "text-[var(--color-teal)]"
                          : "text-[var(--color-muted)]",
                      )}
                    >
                      {formatRatingDelta(row.lastDelta)}
                    </span>
                    <span className="text-right font-bold tabular-nums sm:w-12">
                      {Math.round(row.rating)}
                    </span>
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

function Lineup({ ids, people }: { ids: string[]; people: People }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="flex flex-wrap gap-0.5">
        {ids.map((id) => {
          const p = people.get(id);
          return (
            <Avatar
              key={id}
              name={p?.name ?? "?"}
              color={p?.color ?? "#39ff14"}
              size="sm"
            />
          );
        })}
      </span>
      <span className="min-w-0 break-words font-semibold">
        {ids.map((id) => people.get(id)?.name ?? "Player").join(" & ")}
      </span>
    </span>
  );
}

function LineupList({
  rows,
  people,
  limit,
}: {
  rows: TeamLineupStat[];
  people: People;
  limit: number;
}) {
  return (
    <ol className="space-y-2">
      {rows.slice(0, limit).map((row) => (
        <li
          key={row.key}
          className="flex flex-col gap-1 rounded-xl border border-[var(--color-divider)] bg-[var(--color-tint)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
        >
          <Lineup ids={row.memberIds} people={people} />
          <span className="text-sm tabular-nums shrink-0 text-[var(--color-muted)]">
            <span className="font-bold text-[var(--color-teal)]">
              {row.wins}W
            </span>{" "}
            · {row.played} · {formatWinPct(row.wins, row.played)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function BestTeams({
  stats,
  people,
  limit = 5,
}: {
  stats: TeamAndCoopStats;
  people: People;
  limit?: number;
}) {
  if (stats.teamGames === 0) return null;
  // Lineups of exactly two are already covered by partners.
  const bigLineups = stats.lineups.filter((l) => l.memberIds.length > 2);
  return (
    <section className="neon-panel rounded-3xl p-5 space-y-4">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--color-cyan)]">
          Best teams
        </h2>
        <p className="text-sm text-[var(--color-muted)] mt-0.5">
          From {stats.teamGames} team game{stats.teamGames === 1 ? "" : "s"} ·
          wins · games together · win %
        </p>
      </div>
      {stats.partners.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">
          No teammates yet — teams need at least two players.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
            Partners
          </p>
          <LineupList rows={stats.partners} people={people} limit={limit} />
        </div>
      )}
      {bigLineups.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
            Full lineups
          </p>
          <LineupList rows={bigLineups} people={people} limit={limit} />
        </div>
      )}
    </section>
  );
}

export function CoopRecord({ stats }: { stats: TeamAndCoopStats }) {
  const { coop } = stats;
  if (coop.played === 0) return null;
  return (
    <section className="neon-panel rounded-3xl p-5 space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--color-teal)]">
            Co-op record
          </h2>
          <p className="text-sm text-[var(--color-muted)] mt-0.5">
            The group vs. the game
          </p>
        </div>
        <p className="text-right">
          <span className="stat-number text-3xl text-[var(--color-teal)]">
            {coop.wins}–{coop.played - coop.wins}
          </span>
          <span className="block text-xs text-[var(--color-muted)]">
            {formatWinPct(coop.wins, coop.played)} won
          </span>
        </p>
      </div>
      <ul className="space-y-2">
        {coop.byGame.map((g) => (
          <li key={g.gameId}>
            <Link
              href={`/games/${g.gameId}`}
              className="flex items-center justify-between gap-3 rounded-xl bg-[var(--color-tint)] border border-[var(--color-divider)] px-3 py-2 hover:border-[var(--color-teal)]/40 transition"
            >
              <span className="min-w-0 break-words font-semibold">{g.gameName}</span>
              <span className="text-sm tabular-nums text-[var(--color-muted)] shrink-0">
                <span className="font-bold text-[var(--color-teal)]">{g.wins}W</span>{" "}
                {g.played - g.wins}L
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
