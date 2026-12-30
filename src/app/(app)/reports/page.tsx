import Link from "next/link";
import { format } from "date-fns";
import { cookies } from "next/headers";
import { GroupReport } from "@/components/stats/group-report";
import { StatsGroupFilter } from "@/components/stats/report-filters";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { RecordBookView } from "@/components/stats/record-book";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { requireGroupAccess } from "@/lib/session";
import {
  getGroupCalendarYears,
  getGroupDashboardStats,
  getGroupRatings,
  getGroupRecordBook,
  getGroupYearCalendar,
  getHeadToHead,
  getPersonalStats,
  getReportStats,
} from "@/lib/stats";
import { cn, formatWinPct, parseDateParam } from "@/lib/utils";
import { prisma } from "@/lib/db";
import { ArrowRight } from "@/components/ui/icons";
import { AchievementList } from "@/components/stats/achievement-list";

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

  const [report, headToHead, calendar, personal, ratings, groupMembers, recordBook, dashboardStats] =
    await Promise.all([
    tab === "group"
      ? getReportStats(group.id, { includeGuests, from, to })
      : Promise.resolve(null),
    tab === "group"
      ? getHeadToHead(group.id, membership.id, { includeGuests, from, to })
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
    tab === "group"
      ? getGroupDashboardStats(group.id, { includeGuests })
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
        <Link
          href="/reports/year"
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
        >
          Your year in games<ArrowRight />
        </Link>
      </header>

      <nav aria-label="Report sections" className="flex gap-2 border-b border-[var(--color-border)] pb-px">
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
          <StatsGroupFilter
            group={groupFilter ?? ""}
            groups={allMemberships.map((m) => ({ id: m.groupId, name: m.group.name }))}
          />

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="col-span-2 rounded-3xl bg-[var(--color-teal)] sm:col-span-1 text-[var(--color-on-primary)] p-5 shadow-[var(--glow-lime)]">
              <p className="text-sm font-bold uppercase tracking-wide">
                Wins
              </p>
              <p className="stat-number mt-2 text-4xl sm:text-5xl">{personal.wins}</p>
            </div>
            <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
              <p className="text-sm text-[var(--color-muted)]">Win %</p>
              <p className="stat-number mt-2 text-4xl sm:text-5xl">
                {formatWinPct(personal.wins, personal.played)}
              </p>
            </div>
            <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
              <p className="text-sm text-[var(--color-muted)]">Played</p>
              <p className="stat-number mt-2 text-4xl sm:text-5xl">{personal.played}</p>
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
                Keep playing. Unlocks show up here.
              </p>
            ) : (
              <AchievementList
                items={personal.achievements.map((a) => ({
                  id: a.id,
                  title: a.title,
                  description: a.description,
                  groupName: a.groupName,
                  date: a.unlockedAt,
                }))}
              />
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
                        {row.outcomeMode === "coop"
                          ? row.isWinner
                            ? "Co-op win"
                            : "Co-op loss"
                          : row.isWinner
                            ? "Won"
                            : "Lost"}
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
        <GroupReport
          report={report}
          calendar={calendar}
          calendarYears={calendarYears}
          streaks={dashboardStats?.leaderboards.currentGameStreaks ?? []}
          ratingRows={ratingRows}
          people={people}
          headToHead={headToHead}
          from={from}
          to={to}
          includeGuests={includeGuests}
        />
      )}
    </div>
  );
}
