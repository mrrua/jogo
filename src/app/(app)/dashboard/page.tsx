import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Leaderboard } from "@/components/stats/leaderboard";
import { cookies } from "next/headers";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { OutcomeBadge } from "@/components/history/outcome-badge";
import { Avatar } from "@/components/ui/avatar";
import { getRecentGroupAchievements } from "@/lib/achievements";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { requireGroupAccess } from "@/lib/session";
import {
  GAME_CHAMPION_MIN_GAMES,
  getGroupDashboardStats,
  type GroupDashboardStats,
} from "@/lib/stats";
import { ResultFaces } from "@/components/ui/winner-faces";
import { teamLabel } from "@/lib/outcome";
import { MIN_RECAP_GAMES, recapSeasonYear } from "@/lib/year-recap";
import { countGamesInYear } from "@/lib/year-recap-data";
import { ArrowRight } from "@/components/ui/icons";
import { AchievementList } from "@/components/stats/achievement-list";

export const metadata = { title: "Home" };

/**
 * Home answers three things: what happened last night, who is ahead, and who
 * owns each game. Full rankings, streaks and team stats live in Reports.
 */
export default async function DashboardPage() {
  const { group } = await requireGroupAccess();
  const includeGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );
  const recapYear = recapSeasonYear(new Date());
  const [stats, achievements, recapGames] = await Promise.all([
    getGroupDashboardStats(group.id, { includeGuests }),
    getRecentGroupAchievements(group.id, 6),
    recapYear ? countGamesInYear(group.id, recapYear) : 0,
  ]);
  const hot = stats.hotStreak;
  const topWins = stats.leaderboards.mostWins.slice(0, 5);

  return (
    <div className="space-y-8 md:space-y-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--color-cyan)] mb-2">
            {group.name} · Game Night
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl tracking-tight neon-text">
            Home
          </h1>
          <p className="mt-2 text-[var(--color-ink-soft)]">
            {stats.totalGames === 0
              ? "No games yet — record the first win and start the rivalry."
              : `${stats.totalGames} game${stats.totalGames === 1 ? "" : "s"} recorded. Who’s got bragging rights?`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/reports"
            className="inline-flex h-12 items-center justify-center rounded-xl border border-[var(--color-border)] px-5 font-semibold text-[var(--color-cyan)] hover:border-[var(--color-cyan)]/50 transition"
          >
            Reports
          </Link>
          <Link
            href="/play"
            className="inline-flex h-12 items-center justify-center rounded-xl bg-[var(--color-teal)] px-5 font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)] hover:brightness-110 transition"
          >
            Record a game
          </Link>
        </div>
      </header>

      {stats.totalGames === 0 && (
        <section className="neon-panel neon-panel-hot rounded-3xl p-5 sm:p-6">
          <h2 className="font-[family-name:var(--font-display)] text-2xl">
            Start your rivalry in 3 steps
          </h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                n: 1,
                title: "Record a game",
                body: "Pick it, type who’s playing, and tap who won.",
                href: "/play",
                cta: "Record a game",
              },
              {
                n: 2,
                title: "Let them in",
                body: "Show the join code, so everyone can see the results.",
                href: "/members#add",
                cta: "Show join code",
              },
              {
                n: 3,
                title: "See the rivalry",
                body: "Streaks, champions, and head-to-heads light up here.",
                href: "/reports",
                cta: "Peek at reports",
              },
            ].map((step) => (
              <li
                key={step.n}
                className="rounded-2xl bg-[var(--color-tint)] border border-[var(--color-divider)] p-4"
              >
                <p className="stat-number text-3xl text-[var(--color-teal)]">
                  {step.n}
                </p>
                <p className="mt-1 font-semibold">{step.title}</p>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  {step.body}
                </p>
                <Link
                  href={step.href}
                  className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
                >
                  {step.cta}
                  <ArrowRight />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Only around New Year, and only when there's something to look back on. */}
      {recapGames >= MIN_RECAP_GAMES && (
        <Link
          href={`/reports/year/${recapYear}`}
          className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-[var(--color-cyan)]/50 bg-[var(--color-panel)] px-4 py-2 font-semibold hover:border-[var(--color-cyan)]"
        >
          Your {recapYear} in games
          <span className="shrink-0 text-sm text-[var(--color-cyan)]">
            Look back<ArrowRight />
          </span>
        </Link>
      )}

      <section className="rounded-3xl neon-panel neon-panel-hot p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-amber)]">
            Hot streak
          </p>
          {hot ? (
            <div className="mt-3 flex items-center gap-3">
              <Avatar
                name={hot.displayName}
                color={hot.avatarColor}
                size="lg"
              />
              <div>
                <p className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-ink)]">
                  {hot.displayName}
                </p>
                <p className="text-[var(--color-amber)] font-bold">
                  {hot.currentStreak}-game winning streak
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[var(--color-muted)]">
              Two wins in a row light this up.
            </p>
          )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-ink)]">
            <span className="md:hidden">Latest night</span>
            <span className="max-md:hidden">Last nights</span>
          </h2>
          <Link
            href="/history"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
          >
            Full history<ArrowRight />
          </Link>
        </div>
        {stats.recentNights.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Your first win is waiting to be recorded.
          </p>
        ) : (
          <ul className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
            {stats.recentNights.map((night, i) => (
              // Phones show the latest only, so the standings aren’t far down.
              <li key={night.dateKey} className={i > 0 ? "max-md:hidden" : undefined}>
                <NightPanel night={night} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2 items-start">
        <div className="space-y-3">
          <Leaderboard
            title="Standings"
            subtitle="All-time wins. Every ranking is in Reports."
            rows={topWins}
            metric="wins"
            accent="lime"
            useCompetitionRanks
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <GuestStatsToggle includeGuests={includeGuests} />
            <Link
              href="/reports"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
            >
              All rankings in Reports<ArrowRight />
            </Link>
          </div>
        </div>

        <div className="neon-panel rounded-3xl p-5">
          <div className="mb-4">
            <h2 className="font-[family-name:var(--font-display)] text-2xl neon-text-pink">
              Who owns each game
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              The highest Skill in each game, after {GAME_CHAMPION_MIN_GAMES}{" "}
              games. Ties share it.
            </p>
          </div>
          {stats.gameChampions.length === 0 ? (
            <p className="text-[var(--color-muted)]">
              Crowns appear once someone has played a game {GAME_CHAMPION_MIN_GAMES} times.
            </p>
          ) : (
            <ul className="space-y-2">
              {stats.gameChampions.map((champ) => (
                <li
                  key={champ.gameId}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-tint)] border border-[var(--color-divider)] px-3 py-1.5"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/games/${champ.gameId}`}
                      className="flex min-h-11 flex-col justify-center py-1 hover:text-[var(--color-cyan)]"
                    >
                      <span className="break-words font-semibold leading-snug">
                        {champ.gameName}
                      </span>
                      <span className="text-xs text-[var(--color-muted)]">
                        {champ.timesPlayed} played · {champ.championSkill} skill
                      </span>
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 max-w-[55%]">
                    {champ.champions.map((c) => (
                      <Link
                        key={c.memberId}
                        href={`/players/${c.memberId}`}
                        className="flex min-h-11 items-center gap-1.5"
                      >
                        <Avatar name={c.name} color={c.color} size="sm" />
                        <span className="text-sm font-bold text-[var(--color-amber)]">
                          {c.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {achievements.length > 0 && (
        <section>
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
            Recent achievements
          </h2>
          <AchievementList
            className="sm:grid-cols-2 lg:grid-cols-3"
            items={achievements.map((a) => ({
              id: a.id,
              title: a.rule?.title ?? a.ruleId,
              description: a.rule?.description,
              person: { id: a.memberId, name: a.memberName, color: a.memberColor },
              date: a.unlockedAt,
            }))}
          />
        </section>
      )}
    </div>
  );
}

/** Most games listed for one night before it links to the rest. */
const GAMES_PER_NIGHT = 4;

function NightPanel({
  night,
}: {
  night: GroupDashboardStats["recentNights"][number];
}) {
  const count = night.games.length;
  // Never hide just one: its row takes no more room than the link would.
  const shown = count > GAMES_PER_NIGHT + 1 ? night.games.slice(0, GAMES_PER_NIGHT) : night.games;
  const href = `/nights/${night.dateKey}`;
  return (
    <div className="neon-panel overflow-hidden rounded-3xl">
      <h3>
        <Link
          href={href}
          className="flex min-h-12 items-center justify-between gap-3 border-b border-[var(--color-divider)] px-4 py-2 transition hover:bg-[var(--color-tint)]"
        >
          <span className="font-semibold">
            {format(parseISO(night.dateKey), "EEEE, MMM d")}
          </span>
          <span className="shrink-0 text-sm text-[var(--color-muted)]">
            {count} game{count === 1 ? "" : "s"}
            <ArrowRight />
          </span>
        </Link>
      </h3>
      <ul className="divide-y divide-[var(--color-divider)]">
        {shown.map((game) => (
          <li key={game.id}>
            <Link
              href={`/history/${game.id}`}
              className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 transition hover:bg-[var(--color-tint)] max-[359px]:flex-col max-[359px]:items-start max-[359px]:gap-1"
            >
              <span className="line-clamp-2 min-w-0 flex-1 break-words font-medium leading-snug">
                {game.gameName}
              </span>
              {game.outcomeMode === "coop" ? (
                <OutcomeBadge mode={game.outcomeMode} coopWon={game.coopWon} />
              ) : (
                <ResultFaces
                  className="max-w-[45%] shrink-0 max-[359px]:max-w-full"
                  mode={game.outcomeMode}
                  winners={game.winners}
                  teamLabel={game.winningTeam != null ? teamLabel(game.winningTeam) : null}
                />
              )}
            </Link>
          </li>
        ))}
      </ul>
      {count > shown.length && (
        <Link
          href={href}
          className="flex min-h-11 items-center border-t border-[var(--color-divider)] px-4 text-sm font-semibold text-[var(--color-teal)] hover:bg-[var(--color-tint)]"
        >
          {count - shown.length} more that night
          <ArrowRight />
        </Link>
      )}
    </div>
  );
}
