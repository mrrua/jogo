import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ActivityCalendar } from "@/components/stats/activity-calendar";
import { PieChart } from "@/components/stats/pie-chart";
import { cookies } from "next/headers";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { Avatar } from "@/components/ui/avatar";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { requireFamilyAccess } from "@/lib/session";
import { getHeadToHead, getReportStats } from "@/lib/stats";
import { formatWinPct, parseDateParam } from "@/lib/utils";

export const metadata = { title: "Reports" };

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
}) {
  const { family, membership } = await requireFamilyAccess();
  const sp = await searchParams;
  const includeGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );
  const from = parseDateParam(sp.from, "start");
  const to = parseDateParam(sp.to, "end");
  const fromValue = from ? format(from, "yyyy-MM-dd") : "";
  const toValue = to ? format(to, "yyyy-MM-dd") : "";
  const hasRange = Boolean(from || to);

  const [report, headToHead] = await Promise.all([
    getReportStats(family.id, { includeGuests, from, to }),
    getHeadToHead(family.id, membership.id, { includeGuests }),
  ]);

  const exportParams = new URLSearchParams();
  if (fromValue) exportParams.set("from", fromValue);
  if (toValue) exportParams.set("to", toValue);
  const exportHref = `/api/export/sessions.csv${
    exportParams.size > 0 ? `?${exportParams.toString()}` : ""
  }`;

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

      <section className="neon-panel rounded-3xl p-5 space-y-4">
        <form
          method="get"
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label
              htmlFor="report-from"
              className="block text-sm font-medium text-[var(--color-ink-soft)] mb-1"
            >
              From
            </label>
            <input
              id="report-from"
              type="date"
              name="from"
              defaultValue={fromValue}
              className="w-full h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] outline-none focus:border-[var(--color-teal)] focus:shadow-[var(--glow-lime)]"
            />
          </div>
          <div className="flex-1">
            <label
              htmlFor="report-to"
              className="block text-sm font-medium text-[var(--color-ink-soft)] mb-1"
            >
              To
            </label>
            <input
              id="report-to"
              type="date"
              name="to"
              defaultValue={toValue}
              className="w-full h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] outline-none focus:border-[var(--color-teal)] focus:shadow-[var(--glow-lime)]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)] hover:brightness-110 transition"
            >
              Apply
            </button>
            {hasRange && (
              <Link
                href="/reports"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--color-border)] px-4 text-sm font-semibold text-[var(--color-ink-soft)] hover:border-[var(--color-cyan)]/50 transition"
              >
                Clear
              </Link>
            )}
          </div>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GuestStatsToggle includeGuests={includeGuests} />
          <a
            href={exportHref}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--color-cyan)]/40 px-4 text-sm font-semibold text-[var(--color-cyan)] hover:border-[var(--color-cyan)] hover:shadow-[var(--glow-cyan)] transition"
          >
            Export CSV
          </a>
        </div>
      </section>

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
          <p className="text-sm text-[var(--color-muted)]">
            {hasRange ? "Nights (range)" : "Nights (12 wks)"}
          </p>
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

      <section className="neon-panel rounded-3xl p-5">
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-cyan)]">
          Head-to-head vs you
        </h2>
        <p className="mb-4 text-sm text-[var(--color-muted)]">
          Every game you shared with each rival (all time)
        </p>
        {headToHead.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">
            Play a game together to start a rivalry.
          </p>
        ) : (
          <ul className="space-y-2">
            {headToHead.map((row) => {
              const leading =
                row.yourWins > row.theirWins
                  ? "you"
                  : row.theirWins > row.yourWins
                    ? "them"
                    : "tie";
              return (
                <li key={row.memberId}>
                  <Link
                    href={`/players/${row.memberId}`}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/5 px-3 py-3 hover:border-[var(--color-teal)]/50 transition"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={row.displayName}
                        color={row.avatarColor}
                        size="sm"
                      />
                      <span className="font-semibold truncate">
                        {row.displayName}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums text-right">
                      <span
                        className={`font-bold ${
                          leading === "you"
                            ? "text-[var(--color-teal)]"
                            : "text-[var(--color-ink-soft)]"
                        }`}
                      >
                        You {row.yourWins}
                      </span>
                      <span className="text-[var(--color-muted)]"> – </span>
                      <span
                        className={`font-bold ${
                          leading === "them"
                            ? "text-[var(--color-amber)]"
                            : "text-[var(--color-ink-soft)]"
                        }`}
                      >
                        {row.theirWins} Them
                      </span>
                      <span className="block text-xs text-[var(--color-muted)]">
                        {row.meetings} shared game
                        {row.meetings === 1 ? "" : "s"}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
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
