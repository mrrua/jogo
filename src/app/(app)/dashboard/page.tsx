import Link from "next/link";
import { format } from "date-fns";
import { Leaderboard } from "@/components/stats/leaderboard";
import { cookies } from "next/headers";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { OutcomeBadge } from "@/components/history/outcome-badge";
import { Avatar } from "@/components/ui/avatar";
import { getRecentGroupAchievements } from "@/lib/achievements";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { requireGroupAccess } from "@/lib/session";
import { getGroupDashboardStats } from "@/lib/stats";
import { ResultFaces } from "@/components/ui/winner-faces";
import { teamLabel } from "@/lib/outcome";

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
  const [stats, achievements] = await Promise.all([
    getGroupDashboardStats(group.id, { includeGuests }),
    getRecentGroupAchievements(group.id, 6),
  ]);
  const hot = stats.hotStreak;
  const lastNights = stats.recentSessions.slice(0, 3);
  const topWins = stats.leaderboards.mostWins.slice(0, 5);

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-float-in">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--color-cyan)] mb-2">
            {group.name} · Game Night
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl tracking-tight neon-text">
            Home
          </h1>
          <p className="mt-2 text-[var(--color-ink-soft)]">
            {stats.totalGames === 0
              ? "No games yet — log the first win and start the rivalry."
              : `${stats.totalGames} game${stats.totalGames === 1 ? "" : "s"} logged. Who’s got bragging rights?`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <GuestStatsToggle includeGuests={includeGuests} />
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
        <section className="neon-panel neon-panel-hot rounded-3xl p-5 sm:p-6 animate-float-in">
          <h2 className="font-[family-name:var(--font-display)] text-2xl">
            Start your rivalry in 3 steps
          </h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                n: 1,
                title: "Invite",
                body: "Share a join link or add the people who play with you.",
                href: "/members",
                cta: "Add players →",
              },
              {
                n: 2,
                title: "Record 3 games",
                body: "Pick a game, choose players, and mark who won.",
                href: "/play",
                cta: "Record a game →",
              },
              {
                n: 3,
                title: "See the rivalry",
                body: "Streaks, champions, and head-to-heads light up here.",
                href: "/reports",
                cta: "Peek at reports →",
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
                  className="mt-3 inline-block text-sm font-semibold text-[var(--color-teal)]"
                >
                  {step.cta}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-3 animate-float-in [animation-delay:80ms]">
        <div className="rounded-3xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-5 shadow-[var(--glow-lime)]">
          <p className="text-sm font-bold uppercase tracking-wide">
            Games played
          </p>
          <p className="stat-number mt-2 text-6xl">{stats.totalGames}</p>
        </div>
        <div className="rounded-3xl neon-panel neon-panel-hot p-5 sm:col-span-2">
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
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-ink)]">
            Last nights
          </h2>
          <Link
            href="/history"
            className="text-sm font-semibold text-[var(--color-teal)]"
          >
            Full history →
          </Link>
        </div>
        {lastNights.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Your first win is waiting to be recorded.
          </p>
        ) : (
          <ul className="neon-panel rounded-3xl overflow-hidden divide-y divide-[var(--color-divider)]">
            {lastNights.map((session) => (
              <li key={session.id}>
                <Link
                  href={`/history/${session.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)] transition"
                >
                  <div className="min-w-0">
                    <p className="font-semibold flex items-center gap-2">
                      <span className="truncate">{session.gameName}</span>
                      <OutcomeBadge
                        mode={session.outcomeMode}
                        coopWon={session.coopWon}
                      />
                    </p>
                    <p className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
                      <span className="truncate">
                        {format(session.playedAt, "MMM d · h:mm a")}
                      </span>
                      {session.outcomeMode !== "coop" && (
                        <ResultFaces
                          mode={session.outcomeMode}
                          winners={session.winners}
                          teamLabel={
                            session.winningTeam != null
                              ? teamLabel(session.winningTeam)
                              : null
                          }
                        />
                      )}
                    </p>
                  </div>
                  <span className="text-[var(--color-teal)] text-lg font-bold">
                    →
                  </span>
                </Link>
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
          <Link
            href="/reports"
            className="block text-right text-sm font-semibold text-[var(--color-teal)]"
          >
            All rankings in Reports →
          </Link>
        </div>

        <div className="neon-panel rounded-3xl p-5">
          <div className="mb-4">
            <h2 className="font-[family-name:var(--font-display)] text-2xl neon-text-pink">
              Who owns each game
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              Reigning champ by title — ties share the crown
            </p>
          </div>
          {stats.gameChampions.length === 0 ? (
            <p className="text-[var(--color-muted)]">
              Crowns appear once you log winners.
            </p>
          ) : (
            <ul className="space-y-2">
              {stats.gameChampions.map((champ) => (
                <li
                  key={champ.gameId}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-tint)] border border-[var(--color-divider)] px-3 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/games/${champ.gameId}`}
                      className="font-semibold truncate hover:text-[var(--color-cyan)]"
                    >
                      {champ.gameName}
                    </Link>
                    <p className="text-xs text-[var(--color-muted)]">
                      {champ.timesPlayed} played · {champ.championSkill} skill
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 max-w-[55%]">
                    {champ.champions.map((c) => (
                      <Link
                        key={c.memberId}
                        href={`/players/${c.memberId}`}
                        className="flex items-center gap-1.5"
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
          <ul className="flex gap-3 overflow-x-auto pb-2">
            {achievements.map((a) => (
              <li key={a.id} className="shrink-0">
                <Link
                  href={`/players/${a.memberId}`}
                  className="flex items-center gap-3 rounded-2xl neon-panel px-4 py-3 hover:border-[var(--color-amber)]/50 transition"
                >
                  <Avatar name={a.memberName} color={a.memberColor} size="sm" />
                  <div>
                    <p className="font-semibold text-[var(--color-amber)]">
                      {a.rule?.title ?? a.ruleId}
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      {a.memberName} · {format(a.unlockedAt, "MMM d")}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
