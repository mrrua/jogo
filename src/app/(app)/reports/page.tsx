import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ActivityCalendar } from "@/components/stats/activity-calendar";
import { PieChart } from "@/components/stats/pie-chart";
import { requireFamilyAccess } from "@/lib/session";
import { getReportStats } from "@/lib/stats";
import { formatWinPct } from "@/lib/utils";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const { family } = await requireFamilyAccess();
  const report = await getReportStats(family.id);

  const winsSlices = report.memberBreakdown.map((m) => ({
    label: m.displayName,
    value: m.wins,
    color: m.avatarColor,
  }));

  const playedSlices = report.memberBreakdown.map((m) => ({
    label: m.displayName,
    value: m.played,
    color: m.avatarColor,
  }));

  const gameSlices = report.gameBreakdown.map((g) => ({
    label: g.name,
    value: g.count,
    color: "",
  }));

  const maxWinPct = Math.max(...report.memberBreakdown.map((m) => m.winPct), 0);
  const nightsPlayed = report.calendarDays.filter((d) => d.count > 0).length;
  const busiest = [...report.calendarDays].sort((a, b) => b.count - a.count)[0];

  return (
    <div className="space-y-10">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
          {family.name}
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Reports
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          A deeper cut of who’s playing, winning, and owning the table.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-5 shadow-[var(--glow-lime)]">
          <p className="text-sm font-bold uppercase tracking-wide opacity-70">
            Games logged
          </p>
          <p className="stat-number mt-2 text-5xl">{report.totalGames}</p>
        </div>
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <p className="text-sm text-[var(--color-muted)]">Active rivals</p>
          <p className="stat-number mt-2 text-5xl">
            {report.memberBreakdown.length}
          </p>
        </div>
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <p className="text-sm text-[var(--color-muted)]">Titles played</p>
          <p className="stat-number mt-2 text-5xl">
            {report.gameBreakdown.length}
          </p>
        </div>
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <p className="text-sm text-[var(--color-muted)]">Nights (12 wks)</p>
          <p className="stat-number mt-2 text-5xl">{nightsPlayed}</p>
        </div>
      </section>

      {report.topRivalry && (
        <section className="neon-panel neon-panel-hot rounded-3xl p-5 sm:p-6">
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-amber)]">
            Top rivalry
          </p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-2xl sm:text-3xl">
            {report.topRivalry.aName}{" "}
            <span className="text-[var(--color-muted)] font-sans text-lg">
              vs
            </span>{" "}
            {report.topRivalry.bName}
          </p>
          <p className="mt-2 text-[var(--color-ink-soft)]">
            <span className="font-bold text-[var(--color-teal)]">
              {report.topRivalry.aWins}–{report.topRivalry.bWins}
            </span>{" "}
            across {report.topRivalry.meetings} shared games
          </p>
        </section>
      )}

      <section className="neon-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-cyan)]">
              Game calendar
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              When the table lights up
            </p>
          </div>
          {busiest && busiest.count > 0 && (
            <p className="text-sm text-[var(--color-ink-soft)]">
              Busiest night:{" "}
              <span className="font-semibold text-[var(--color-teal)]">
                {format(parseISO(busiest.dateKey), "MMM d")}
              </span>{" "}
              · {busiest.count} games
            </p>
          )}
        </div>
        <ActivityCalendar days={report.calendarDays} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <PieChart title="Wins by member" slices={winsSlices} />
        <PieChart title="Games played by member" slices={playedSlices} />
      </section>

      <PieChart title="Plays by game" slices={gameSlices} />

      <section className="neon-panel rounded-3xl p-5">
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
          Win percentage
        </h2>
        {report.memberBreakdown.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">No data yet.</p>
        ) : (
          <ul className="space-y-3">
            {report.memberBreakdown
              .slice()
              .sort((a, b) => b.winPct - a.winPct || b.wins - a.wins)
              .map((m) => (
                <li key={m.memberId}>
                  <Link
                    href={`/players/${m.memberId}`}
                    className="block group"
                  >
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <span className="font-semibold group-hover:text-[var(--color-cyan)]">
                        {m.displayName}
                      </span>
                      <span className="text-sm tabular-nums text-[var(--color-muted)]">
                        {formatWinPct(m.wins, m.played)} · {m.wins}/{m.played}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[var(--color-teal)] to-[var(--color-cyan)]"
                        style={{
                          width: `${Math.max(
                            6,
                            maxWinPct === 0
                              ? 0
                              : (m.winPct / maxWinPct) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </Link>
                </li>
              ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-ink)]">
            Night by night
          </h2>
          <p className="text-sm text-[var(--color-muted)]">
            Games played and who took the win
          </p>
        </div>
        {report.nights.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Log a few games to build your night history.
          </p>
        ) : (
          <ul className="space-y-3">
            {report.nights.map((night) => (
              <li
                key={night.dateKey}
                className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between gap-3">
                  <p className="font-semibold">
                    {format(parseISO(night.dateKey), "EEEE, MMM d, yyyy")}
                  </p>
                  <p className="text-sm text-[var(--color-muted)]">
                    {night.sessions.length} game
                    {night.sessions.length === 1 ? "" : "s"}
                  </p>
                </div>
                <ul className="divide-y divide-white/5">
                  {night.sessions.map((session) => (
                    <li key={session.id}>
                      <Link
                        href={`/history/${session.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.04] transition"
                      >
                        <span className="font-medium truncate">
                          {session.gameName}
                        </span>
                        <span className="shrink-0 text-sm">
                          {session.winnerName ? (
                            <span className="font-semibold text-[var(--color-amber)]">
                              {session.winnerName}
                            </span>
                          ) : (
                            <span className="text-[var(--color-muted)]">
                              No winner
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
