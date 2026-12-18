import Link from "next/link";
import { format } from "date-fns";
import {
  GameStreakLeaderboard,
  Leaderboard,
} from "@/components/stats/leaderboard";
import { cookies } from "next/headers";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { OutcomeBadge } from "@/components/history/outcome-badge";
import {
  BestTeams,
  CoopRecord,
  RatingLeaderboard,
} from "@/components/stats/team-stats";
import { Avatar } from "@/components/ui/avatar";
import { getRecentGroupAchievements } from "@/lib/achievements";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { competitionRank, rankLabel } from "@/lib/ranking";
import { requireGroupAccess } from "@/lib/session";
import { getGroupDashboardStats, MIN_GAMES_FOR_WIN_PCT } from "@/lib/stats";
import { formatWinPct } from "@/lib/utils";
import { ResultFaces } from "@/components/ui/winner-faces";
import { teamLabel } from "@/lib/outcome";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { group } = await requireGroupAccess();
  const includeGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );
  const [stats, achievements] = await Promise.all([
    getGroupDashboardStats(group.id, { includeGuests }),
    getRecentGroupAchievements(group.id, 6),
  ]);
  const maxPlayed = stats.mostPlayed[0]?.count ?? 1;
  const hot = stats.hotStreak;
  const mostPlayedScores = stats.mostPlayed.map((g) => g.count);
  const people = new Map(
    stats.memberStats.map((m) => [
      m.memberId,
      { name: m.displayName, color: m.avatarColor },
    ]),
  );
  const visibleRatings = stats.ratings.filter((r) => people.has(r.memberId));
  const hasTeamOrCoop =
    stats.teamCoop.teamGames > 0 || stats.teamCoop.coop.played > 0;

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-float-in">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--color-cyan)] mb-2">
            {group.name} · Game Night
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl tracking-tight neon-text">
            Scoreboard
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
              Record a few games to light this up.
            </p>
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

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="neon-panel rounded-3xl p-5">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-cyan)]">
                Most played games
              </h2>
              <p className="text-sm text-[var(--color-muted)]">
                What hits the table most often
              </p>
            </div>
            <Link
              href="/games"
              className="text-sm font-semibold text-[var(--color-teal)]"
            >
              Catalog →
            </Link>
          </div>
          {stats.mostPlayed.length === 0 ? (
            <p className="text-[var(--color-muted)]">No plays yet.</p>
          ) : (
            <ul className="space-y-3">
              {stats.mostPlayed.map((game, index) => {
                const { rank, isTieContinuation } = competitionRank(
                  index,
                  mostPlayedScores,
                );
                return (
                <li key={game.gameId}>
                  <Link
                    href={`/games/${game.gameId}`}
                    className="block group"
                  >
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <span className="font-semibold group-hover:text-[var(--color-cyan)] transition">
                        <span className="text-[var(--color-muted)] mr-2">
                          {rankLabel(rank, isTieContinuation)}
                        </span>
                        {game.name}
                      </span>
                      <span className="text-sm font-bold tabular-nums text-[var(--color-cyan)]">
                        {game.count}×
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--color-tint)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[var(--color-cyan)] to-[var(--color-teal)]"
                        style={{
                          width: `${Math.max(8, (game.count / maxPlayed) * 100)}%`,
                        }}
                      />
                    </div>
                  </Link>
                </li>
              );
              })}
            </ul>
          )}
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
                      {champ.timesPlayed} played · {champ.championWins} win
                      {champ.championWins === 1 ? "" : "s"}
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

      <section className="grid gap-4 lg:grid-cols-2">
        <RatingLeaderboard rows={visibleRatings} limit={5} />
        <Leaderboard
          title="All-time wins"
          rows={stats.leaderboards.mostWins}
          metric="wins"
          accent="lime"
          useCompetitionRanks
        />
        <Leaderboard
          title="Win percentage"
          subtitle={`Min ${MIN_GAMES_FOR_WIN_PCT} games — no flukes`}
          rows={stats.leaderboards.highestWinPct}
          metric="winPct"
          accent="cyan"
          useCompetitionRanks
        />
        <Leaderboard
          title="Most games played"
          rows={stats.leaderboards.mostPlayedMembers}
          metric="played"
          accent="pink"
          useCompetitionRanks
        />
        <GameStreakLeaderboard
          title="Current game streaks"
          subtitle="Consecutive wins in a single game"
          rows={stats.leaderboards.currentGameStreaks}
        />
      </section>

      {hasTeamOrCoop && (
        <section className="grid gap-4 lg:grid-cols-2">
          <BestTeams stats={stats.teamCoop} people={people} limit={3} />
          <CoopRecord stats={stats.teamCoop} />
        </section>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-ink)]">
            Recent nights
          </h2>
          <Link
            href="/history"
            className="text-sm font-semibold text-[var(--color-teal)]"
          >
            Full history →
          </Link>
        </div>
        {stats.recentSessions.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Your first win is waiting to be recorded.
          </p>
        ) : (
          <ul className="neon-panel rounded-3xl overflow-hidden divide-y divide-[var(--color-divider)]">
            {stats.recentSessions.map((session) => (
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

      {stats.memberStats.some((m) => m.played > 0) && (
        <section>
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4 text-[var(--color-cyan)]">
            Rivals
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stats.memberStats
              .filter((m) => m.played > 0)
              .sort((a, b) => b.wins - a.wins)
              .map((member) => (
                <Link
                  key={member.memberId}
                  href={`/players/${member.memberId}`}
                  className="flex items-center gap-3 rounded-2xl neon-panel p-4 hover:border-[var(--color-teal)]/50 transition"
                >
                  <Avatar
                    name={member.displayName}
                    color={member.avatarColor}
                  />
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {member.displayName}
                    </p>
                    <p className="text-sm text-[var(--color-muted)]">
                      <span className="text-[var(--color-teal)] font-bold">
                        {member.wins}W
                      </span>{" "}
                      · {formatWinPct(member.wins, member.played)} ·{" "}
                      {member.played} played
                    </p>
                  </div>
                </Link>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
