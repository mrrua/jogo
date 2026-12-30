import Link from "next/link";
import { format } from "date-fns";
import { ActivityCalendar } from "@/components/stats/activity-calendar";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { GameStreakLeaderboard } from "@/components/stats/leaderboard";
import { RankedBars } from "@/components/stats/ranked-bars";
import { ReportDateFilter } from "@/components/stats/report-filters";
import {
  BestTeams,
  CoopRecord,
  RatingLeaderboard,
  type People,
} from "@/components/stats/team-stats";
import { Avatar } from "@/components/ui/avatar";
import { ArrowRight } from "@/components/ui/icons";
import type { CalendarDay } from "@/lib/calendar";
import type {
  GameStreak,
  HeadToHeadRow,
  RatedMember,
  ReportStats,
} from "@/lib/stats";
import { count, formatWinPct } from "@/lib/utils";

const dateParam = (date: Date | null) => (date ? format(date, "yyyy-MM-dd") : "");

function withQuery(path: string, params: Record<string, string>) {
  const kept = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
  return kept.size > 0 ? `${path}?${kept}` : path;
}

/** "between Dec 1, 2026 and Dec 5, 2026", or one-sided. */
function rangeText(from: Date | null, to: Date | null) {
  const day = (date: Date) => format(date, "MMM d, yyyy");
  if (from && to) return `between ${day(from)} and ${day(to)}`;
  return from ? `since ${day(from)}` : `up to ${day(to!)}`;
}

function Total({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 sm:p-5">
      <p className="text-sm text-[var(--color-muted)]">{label}</p>
      <p className="stat-number mt-2 text-4xl sm:text-5xl">{value}</p>
    </div>
  );
}

/** Reports, Group: the group's numbers for a range of dates, or all time. */
export function GroupReport({
  report,
  calendar,
  calendarYears,
  streaks,
  ratingRows,
  people,
  headToHead,
  from,
  to,
  includeGuests,
}: {
  report: ReportStats;
  calendar: { year: number; days: CalendarDay[]; nightsPlayed: number };
  calendarYears: number[];
  streaks: GameStreak[];
  ratingRows: RatedMember[];
  people: People;
  headToHead: HeadToHeadRow[];
  from: Date | null;
  to: Date | null;
  includeGuests: boolean;
}) {
  const ranged = Boolean(from || to);
  const dates = { from: dateParam(from), to: dateParam(to) };
  const { year } = calendar;

  if (report.totalGames === 0 && !ranged) {
    return (
      <div className="space-y-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        <div>
          <h2 className="text-lg font-semibold">No games yet</h2>
          <p className="mt-1 text-[var(--color-muted)]">
            Wins, Skill and rivalries show up here once you’ve recorded a game.
          </p>
        </div>
        <Link
          href="/play"
          className="inline-flex h-12 items-center rounded-xl bg-[var(--color-teal)] px-5 font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
        >
          Record a game
        </Link>
      </div>
    );
  }

  // With no games in the dates, only what covers all dates is left to show.
  const hasGames = report.totalGames > 0;
  const hasTeams = report.teamCoop.teamGames > 0;
  const hasCoop = report.teamCoop.coop.played > 0;
  const sections = [
    { id: "calendar", label: "Calendar", show: true },
    { id: "wins", label: "Wins", show: hasGames },
    { id: "games", label: "Games", show: hasGames },
    { id: "streaks", label: "Streaks", show: true },
    { id: "skill", label: "Skill", show: true },
    { id: "teams", label: "Teams", show: hasTeams },
    { id: "coop", label: "Co-op", show: hasCoop },
    { id: "head-to-head", label: "Head-to-head", show: hasGames },
  ].filter((section) => section.show);

  return (
    <div className="space-y-10">
      <section className="neon-panel space-y-4 rounded-3xl p-5">
        <ReportDateFilter year={String(year)} from={dates.from} to={dates.to} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GuestStatsToggle includeGuests={includeGuests} />
          <a
            href={withQuery("/api/export/sessions.csv", dates)}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--color-cyan)]/40 px-4 text-sm font-semibold text-[var(--color-cyan)] transition hover:border-[var(--color-cyan)] hover:shadow-[var(--glow-cyan)]"
          >
            Export CSV
          </a>
        </div>
      </section>

      {!hasGames && (
        <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <div>
            <h2 className="text-lg font-semibold">
              No games {rangeText(from, to)}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              Everything below covers all dates.
            </p>
          </div>
          <Link
            href={withQuery("/reports", { tab: "group", year: String(year) })}
            scroll={false}
            className="inline-flex h-11 items-center rounded-xl border border-[var(--color-teal)] px-4 text-sm font-semibold text-[var(--color-teal)]"
          >
            Clear dates
          </Link>
        </section>
      )}

      <nav aria-label="On this page" className="flex flex-wrap gap-2">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-border)] bg-[var(--color-panel)] px-4 text-sm font-semibold hover:border-[var(--color-teal)]"
          >
            {section.label}
          </a>
        ))}
      </nav>

      {hasGames && (
        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-3xl bg-[var(--color-teal)] p-4 text-[var(--color-on-primary)] shadow-[var(--glow-lime)] sm:p-5">
            <p className="text-sm font-bold">Games recorded</p>
            <p className="stat-number mt-2 text-4xl sm:text-5xl">
              {report.totalGames}
            </p>
          </div>
          <Total label="Active rivals" value={report.memberBreakdown.length} />
          <Total label="Titles played" value={report.gameBreakdown.length} />
          <Total label="Nights played" value={report.nightsPlayed} />
        </section>
      )}

      {report.topRivalry && (
        <section className="neon-panel neon-panel-hot rounded-3xl p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--color-amber)]">
            Top rivalry
          </h2>
          <p className="mt-2 font-[family-name:var(--font-display)] text-2xl sm:text-3xl">
            {report.topRivalry.aName}{" "}
            <span className="font-sans text-lg text-[var(--color-muted)]">vs</span>{" "}
            {report.topRivalry.bName}
          </p>
          <p className="mt-2 text-[var(--color-ink-soft)]">
            <span className="font-bold text-[var(--color-teal)]">
              {report.topRivalry.aWins}–{report.topRivalry.bWins}
            </span>{" "}
            across {count(report.topRivalry.meetings, "game")} against each other
          </p>
        </section>
      )}

      <section id="calendar" className="neon-panel scroll-mt-20 rounded-3xl p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-cyan)]">
            Game calendar
          </h2>
          <p className="text-sm text-[var(--color-muted)]">
            {calendar.nightsPlayed} night{calendar.nightsPlayed === 1 ? "" : "s"}{" "}
            with games in {year}. The stronger the color, the more games that
            night.
            {ranged && hasGames && " Shows the whole year, not just your dates."}
          </p>
        </div>
        <ActivityCalendar
          days={calendar.days}
          year={year}
          years={calendarYears}
          query={{ tab: "group", ...dates }}
        />
        <Link
          href={hasGames ? withQuery("/history", dates) : "/history"}
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
        >
          {ranged && hasGames
            ? "See the games from your dates in History"
            : "See every game in History"}
          <ArrowRight />
        </Link>
      </section>

      {hasGames && (
        <>
          <div id="wins" className="grid scroll-mt-20 grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="neon-panel rounded-3xl p-5">
              <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
                Wins and win rate
              </h2>
              {report.memberBreakdown.length === 0 ? (
                <p className="text-sm text-[var(--color-muted)]">
                  Only co-op games here, so nobody has won or lost.
                </p>
              ) : (
                <ul className="space-y-3">
                  {report.memberBreakdown
                    .slice()
                    .sort((a, b) => b.wins - a.wins || b.winPct - a.winPct)
                    .map((m) => {
                      const maxWins = Math.max(
                        ...report.memberBreakdown.map((x) => x.wins),
                        1,
                      );
                      return (
                        <li key={m.memberId}>
                          <Link href={`/players/${m.memberId}`} className="group block py-1">
                          <div className="mb-1 flex items-center justify-between gap-3">
                            <span className="min-w-0 break-words font-semibold group-hover:text-[var(--color-cyan)]">
                              {m.displayName}
                            </span>
                            <span className="shrink-0 text-sm tabular-nums text-[var(--color-muted)]">
                              {m.wins} of {m.played} won ·{" "}
                              <span className="font-bold text-[var(--color-ink)]">
                                {formatWinPct(m.wins, m.played)}
                              </span>
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--color-tint)] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(
                                  m.wins === 0 ? 0 : 6,
                                  (m.wins / maxWins) * 100,
                                )}%`,
                                background: m.avatarColor,
                              }}
                            />
                          </div>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              )}
            </section>
            <RankedBars
              title="Games played by member"
              unit="game"
              rows={report.memberBreakdown.map((m) => ({
                label: m.displayName,
                value: m.played,
                color: m.avatarColor,
              }))}
            />
          </div>

          <div id="games" className="scroll-mt-20">
            <RankedBars
              title="Games by title"
              unit="game"
              rows={report.gameBreakdown.map((g) => ({
                label: g.name,
                value: g.count,
              }))}
            />
          </div>
        </>
      )}

      <GameStreakLeaderboard
        title="Current game streaks"
        subtitle={`Wins in a row in one game. A single win isn’t a streak.${
          ranged ? " Covers all dates." : ""
        }`}
        rows={streaks}
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div id="skill" className="scroll-mt-20">
          <RatingLeaderboard
            rows={ratingRows}
            subtitle="Beating stronger players earns more. Always covers all dates."
          />
        </div>
        {(hasTeams || hasCoop) && (
          <div className="space-y-4">
            <div id="teams" className="scroll-mt-20 empty:hidden">
              <BestTeams stats={report.teamCoop} people={people} />
            </div>
            <div id="coop" className="scroll-mt-20 empty:hidden">
              <CoopRecord stats={report.teamCoop} />
            </div>
          </div>
        )}
      </div>

      {hasGames && (
        <section id="head-to-head" className="scroll-mt-20">
          <h2 className="mb-4 font-[family-name:var(--font-display)] text-2xl text-[var(--color-cyan)]">
            Head-to-head vs you
          </h2>
          {headToHead.length === 0 ? (
            <p className="text-[var(--color-muted)]">
              You haven’t played against anyone {ranged ? "in these dates" : "yet"}.
            </p>
          ) : (
            <ul className="space-y-2">
              {headToHead.map((row) => (
                <li key={row.memberId}>
                  <Link
                    href={`/players/${row.memberId}`}
                    className="flex items-center gap-3 rounded-2xl neon-panel px-4 py-3 hover:border-[var(--color-teal)]/40"
                  >
                    <Avatar
                      name={row.displayName}
                      color={row.avatarColor}
                      size="sm"
                    />
                    <span className="flex-1 font-semibold truncate">
                      {row.displayName}
                    </span>
                    <span className="text-sm tabular-nums font-bold">
                      <span className="text-[var(--color-teal)]">
                        {row.yourWins}
                      </span>
                      –
                      <span className="text-[var(--color-amber)]">
                        {row.theirWins}
                      </span>
                    </span>
                    <span className="text-xs text-[var(--color-muted)]">
                      {row.meetings} game{row.meetings === 1 ? "" : "s"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
