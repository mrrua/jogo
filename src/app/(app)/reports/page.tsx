import Link from "next/link";
import { format, parseISO } from "date-fns";
import { cookies } from "next/headers";
import { ActivityCalendar } from "@/components/stats/activity-calendar";
import { PieChart } from "@/components/stats/pie-chart";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { RecordBookView } from "@/components/stats/record-book";
import {
  BestTeams,
  CoopRecord,
  RatingLeaderboard,
} from "@/components/stats/team-stats";
import { Avatar } from "@/components/ui/avatar";
import { OutcomeBadge } from "@/components/history/outcome-badge";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { requireGroupAccess } from "@/lib/session";
import {
  getGroupCalendarYears,
  getGroupRatings,
  getGroupRecordBook,
  getGroupYearCalendar,
  getHeadToHead,
  getPersonalStats,
  getReportStats,
} from "@/lib/stats";
import { cn, formatWinPct, parseDateParam } from "@/lib/utils";
import { prisma } from "@/lib/db";

export const metadata = { title: "Reports" };

type Tab = "you" | "group" | "records";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string | string[];
    group?: string | string[];
    year?: string | string[];
    from?: string | string[];
    to?: string | string[];
  }>;
}) {
  const { group, membership, session } = await requireGroupAccess();
  const sp = await searchParams;
  const tabRaw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab: Tab =
    tabRaw === "you" ? "you" : tabRaw === "records" ? "records" : "group";
  const groupFilterRaw = Array.isArray(sp.group) ? sp.group[0] : sp.group;
  const yearRaw = Array.isArray(sp.year) ? sp.year[0] : sp.year;
  const includeGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );
  const from = parseDateParam(sp.from, "start");
  const to = parseDateParam(sp.to, "end");
  const fromValue = from ? format(from, "yyyy-MM-dd") : "";
  const toValue = to ? format(to, "yyyy-MM-dd") : "";
  const hasRange = Boolean(from || to);

  const allMemberships = await prisma.member.findMany({
    where: { userId: session.user.id, retiredAt: null },
    include: { group: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  const groupFilter =
    groupFilterRaw &&
    groupFilterRaw !== "all" &&
    allMemberships.some((m) => m.groupId === groupFilterRaw)
      ? groupFilterRaw
      : null;

  const calendarYears = await getGroupCalendarYears(group.id);
  const selectedYear = yearRaw
    ? Number(yearRaw)
    : calendarYears[0] ?? new Date().getFullYear();
  const year = calendarYears.includes(selectedYear)
    ? selectedYear
    : calendarYears[0] ?? new Date().getFullYear();

  const [report, headToHead, calendar, personal, ratings, groupMembers, recordBook] =
    await Promise.all([
    tab === "group"
      ? getReportStats(group.id, { includeGuests, from, to })
      : Promise.resolve(null),
    tab === "group"
      ? getHeadToHead(group.id, membership.id, { includeGuests })
      : Promise.resolve([]),
    tab === "group"
      ? getGroupYearCalendar(group.id, year)
      : Promise.resolve(null),
    tab === "you"
      ? getPersonalStats(session.user.id, { groupId: groupFilter })
      : Promise.resolve(null),
    tab === "group" ? getGroupRatings(group.id) : Promise.resolve(null),
    tab === "group"
      ? prisma.member.findMany({
          where: { groupId: group.id },
          select: { id: true, displayName: true, avatarColor: true, isGuest: true },
        })
      : Promise.resolve([]),
    tab === "records"
      ? getGroupRecordBook(group.id, { includeGuests })
      : Promise.resolve(null),
  ]);

  const visibleMembers = groupMembers.filter((m) => includeGuests || !m.isGuest);
  const people = new Map(
    visibleMembers.map((m) => [m.id, { name: m.displayName, color: m.avatarColor }]),
  );
  const ratingRows = visibleMembers
    .map((m) => {
      const r = ratings?.byMember.get(m.id);
      return r ? { ...r, displayName: m.displayName, avatarColor: m.avatarColor } : null;
    })
    .filter((r): r is NonNullable<typeof r> => r != null)
    .sort((a, b) => b.rating - a.rating);

  const exportParams = new URLSearchParams();
  if (fromValue) exportParams.set("from", fromValue);
  if (toValue) exportParams.set("to", toValue);
  const exportHref = `/api/export/sessions.csv${
    exportParams.size > 0 ? `?${exportParams.toString()}` : ""
  }`;

  const tabHref = (next: Tab) => {
    const params = new URLSearchParams();
    params.set("tab", next);
    if (next === "group" && year) params.set("year", String(year));
    if (next === "you" && groupFilter) params.set("group", groupFilter);
    return `/reports?${params.toString()}`;
  };

  return (
    <div className="space-y-10">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
          {group.name}
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Reports
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Your personal stats, the group’s deeper cut, and the all-time record book.
        </p>
      </header>

      <nav className="flex gap-2 border-b border-[var(--color-border)] pb-px">
        <Link
          href={tabHref("you")}
          aria-current={tab === "you" ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center px-4 text-sm font-bold rounded-t-xl border border-b-0 transition",
            tab === "you"
              ? "bg-[var(--color-panel)] border-[var(--color-border)] text-[var(--color-teal)] -mb-px"
              : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-cyan)]",
          )}
        >
          Your stats
        </Link>
        <Link
          href={tabHref("group")}
          aria-current={tab === "group" ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center px-4 text-sm font-bold rounded-t-xl border border-b-0 transition",
            tab === "group"
              ? "bg-[var(--color-panel)] border-[var(--color-border)] text-[var(--color-teal)] -mb-px"
              : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-cyan)]",
          )}
        >
          Group
        </Link>
        <Link
          href={tabHref("records")}
          aria-current={tab === "records" ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center px-4 text-sm font-bold rounded-t-xl border border-b-0 transition",
            tab === "records"
              ? "bg-[var(--color-panel)] border-[var(--color-border)] text-[var(--color-teal)] -mb-px"
              : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-cyan)]",
          )}
        >
          Record book
        </Link>
      </nav>

      {tab === "records" && recordBook && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[var(--color-muted)]">
              All-time bests from {recordBook.totalGames} game
              {recordBook.totalGames === 1 ? "" : "s"}. Ties share a record.
            </p>
            <GuestStatsToggle includeGuests={includeGuests} />
          </div>
          <RecordBookView book={recordBook} people={recordBook.people} />
        </div>
      )}

      {tab === "you" && personal && (
        <div className="space-y-8">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="tab" value="you" />
            <div>
              <label
                htmlFor="stats-group"
                className="block text-sm font-medium text-[var(--color-ink-soft)] mb-1"
              >
                Group filter
              </label>
              <select
                id="stats-group"
                name="group"
                defaultValue={groupFilter ?? "all"}
                className="h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)]"
              >
                <option value="all">Overall (all groups)</option>
                {allMemberships.map((m) => (
                  <option key={m.groupId} value={m.groupId}>
                    {m.group.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="h-11 rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
            >
              Apply
            </button>
          </form>

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-3xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-5 shadow-[var(--glow-lime)]">
              <p className="text-sm font-bold uppercase tracking-wide">
                Wins
              </p>
              <p className="stat-number mt-2 text-5xl">{personal.wins}</p>
            </div>
            <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
              <p className="text-sm text-[var(--color-muted)]">Win %</p>
              <p className="stat-number mt-2 text-5xl">
                {formatWinPct(personal.wins, personal.played)}
              </p>
            </div>
            <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
              <p className="text-sm text-[var(--color-muted)]">Played</p>
              <p className="stat-number mt-2 text-5xl">{personal.played}</p>
            </div>
          </section>

          {!groupFilter && personal.groups.length > 1 && (
            <section className="neon-panel rounded-3xl p-5">
              <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4 text-[var(--color-cyan)]">
                By group
              </h2>
              <ul className="space-y-3">
                {personal.groups.map((g) => (
                  <li key={g.groupId}>
                    <Link
                      href={`/reports?tab=you&group=${g.groupId}`}
                      className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-[var(--color-tint)]"
                    >
                      <span className="font-semibold">{g.groupName}</span>
                      <span className="text-sm tabular-nums text-[var(--color-muted)]">
                        {g.wins}W · {formatWinPct(g.wins, g.played)} ·{" "}
                        {g.played} played
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4 text-[var(--color-amber)]">
              Achievements
            </h2>
            {personal.achievements.length === 0 ? (
              <p className="text-[var(--color-muted)]">
                Keep playing — unlocks show up here.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {personal.achievements.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4"
                  >
                    <p className="font-bold text-[var(--color-teal)]">
                      {a.title}
                    </p>
                    <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
                      {a.description}
                    </p>
                    <p className="mt-2 text-xs text-[var(--color-muted)]">
                      {a.groupName} ·{" "}
                      {format(a.unlockedAt, "MMM d, yyyy")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
              Recent results
            </h2>
            {personal.recent.length === 0 ? (
              <p className="text-[var(--color-muted)]">No games yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
                {personal.recent.map((row) => (
                  <li key={`${row.sessionId}-${row.playedAt.toISOString()}`}>
                    <Link
                      href={`/history/${row.sessionId}`}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
                    >
                      <div>
                        <p className="font-medium">{row.gameName}</p>
                        <p className="text-sm text-[var(--color-muted)]">
                          {row.groupName} ·{" "}
                          {format(row.playedAt, "MMM d, yyyy")}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-bold ${
                          row.isWinner
                            ? "text-[var(--color-teal)]"
                            : "text-[var(--color-muted)]"
                        }`}
                      >
                        {row.isWinner ? "Won" : "Lost"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === "group" && report && calendar && (
        <div className="space-y-10">
          <section className="neon-panel rounded-3xl p-5 space-y-4">
            <form
              method="get"
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <input type="hidden" name="tab" value="group" />
              <input type="hidden" name="year" value={String(year)} />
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
                    href={`/reports?tab=group&year=${year}`}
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
              <p className="text-sm font-bold uppercase tracking-wide">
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
                Nights in {year}
              </p>
              <p className="stat-number mt-2 text-5xl">
                {calendar.nightsPlayed}
              </p>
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
            <div className="mb-4">
              <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-cyan)]">
                Game calendar
              </h2>
              <p className="text-sm text-[var(--color-muted)]">
                GitHub-style year view — darker means more games that night
              </p>
            </div>
            <ActivityCalendar
              days={calendar.days}
              year={year}
              years={calendarYears}
              query={{
                tab: "group",
                from: fromValue || undefined,
                to: toValue || undefined,
              }}
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <PieChart
              title="Wins by member"
              slices={report.memberBreakdown.map((m) => ({
                label: m.displayName,
                value: m.wins,
                color: m.avatarColor,
              }))}
            />
            <PieChart
              title="Games played by member"
              slices={report.memberBreakdown.map((m) => ({
                label: m.displayName,
                value: m.played,
                color: m.avatarColor,
              }))}
            />
          </section>

          <PieChart
            title="Plays by game"
            slices={report.gameBreakdown.map((g) => ({
              label: g.name,
              value: g.count,
              color: "",
            }))}
          />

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
                  .map((m) => {
                    const maxWinPct = Math.max(
                      ...report.memberBreakdown.map((x) => x.winPct),
                      0,
                    );
                    return (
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
                              {formatWinPct(m.wins, m.played)} · {m.wins}/
                              {m.played}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--color-tint)] overflow-hidden">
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
                    );
                  })}
              </ul>
            )}
          </section>

          <section className="grid gap-4 lg:grid-cols-2 items-start">
            <RatingLeaderboard
              rows={ratingRows}
              subtitle="All-time, regardless of the date range. Beating stronger players earns more."
            />
            <div className="space-y-4">
              <BestTeams stats={report.teamCoop} people={people} />
              <CoopRecord stats={report.teamCoop} />
            </div>
          </section>

          <section>
            <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4 text-[var(--color-cyan)]">
              Head-to-head vs you
            </h2>
            {headToHead.length === 0 ? (
              <p className="text-[var(--color-muted)]">
                Play a few games to build rivalries.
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
                        {row.meetings} games
                      </span>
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
                Or open any day from the calendar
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
                    <div className="px-4 py-3 border-b border-[var(--color-divider)] flex items-center justify-between gap-3">
                      <Link
                        href={`/nights/${night.dateKey}`}
                        className="font-semibold hover:text-[var(--color-cyan)]"
                      >
                        {format(parseISO(night.dateKey), "EEEE, MMM d, yyyy")}
                      </Link>
                      <p className="text-sm text-[var(--color-muted)]">
                        {night.sessions.length} game
                        {night.sessions.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <ul className="divide-y divide-[var(--color-divider)]">
                      {night.sessions.map((s) => (
                        <li key={s.id}>
                          <Link
                            href={`/history/${s.id}`}
                            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--color-tint)] transition"
                          >
                            <span className="font-medium truncate flex items-center gap-2">
                              <span className="truncate">{s.gameName}</span>
                              <OutcomeBadge mode={s.outcomeMode} coopWon={s.coopWon} />
                            </span>
                            <span className="shrink-0 text-sm">
                              {s.outcomeMode === "coop" ? null : s.winnerName ? (
                                <span className="font-semibold text-[var(--color-amber)]">
                                  {s.winnerName}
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
      )}
    </div>
  );
}
