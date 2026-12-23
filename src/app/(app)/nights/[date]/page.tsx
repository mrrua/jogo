import type { Metadata } from "next";
import Link from "next/link";
import { OutcomeBadge } from "@/components/history/outcome-badge";
import { describeResult, winningTeamLabel } from "@/lib/outcome";
import { ResultFaces } from "@/components/ui/winner-faces";
import { notFound } from "next/navigation";
import { format, parseISO } from "date-fns";
import { PlayerStack } from "@/components/history/player-stack";
import { BackLink } from "@/components/back-link";
import { requireGroupAccess } from "@/lib/session";
import { getNightDetail } from "@/lib/stats";
import { ArrowLeft } from "@/components/ui/icons";
import { Avatar } from "@/components/ui/avatar";
import { summarizeNight } from "@/lib/nights";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ date: string }>;
}): Promise<Metadata> {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { title: "Game night" };
  return { title: `Game night, ${format(parseISO(date), "MMM d, yyyy")}` };
}

export default async function NightPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  const { group } = await requireGroupAccess();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();

  const night = await getNightDetail(group.id, date);
  if (!night) notFound();

  const summary = summarizeNight(night.sessions);
  const seats = new Map(
    night.sessions.flatMap((s) => s.players.map((p) => [p.memberId, p] as const)),
  );
  const leaders = summary.leaderIds.map((id) => {
    const seat = seats.get(id)!;
    return { id, name: seat.member.displayName, color: seat.member.avatarColor };
  });
  const label = format(parseISO(date), "EEEE, MMMM d, yyyy");

  return (
    <div className="space-y-8">
      <header>
        <BackLink
          href="/reports?tab=group"
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-teal)]"
        >
          <ArrowLeft />Back
        </BackLink>
        <p className="mt-3 text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)]">
          {group.name} · Game night
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl tracking-tight neon-text">
          {label}
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {night.sessions.length === 0
            ? "No games logged this night."
            : `${night.sessions.length} game${night.sessions.length === 1 ? "" : "s"}, ${summary.playerCount} player${summary.playerCount === 1 ? "" : "s"}.`}
        </p>
        {night.sessions.length > 0 && (
          <Link
            href={`/play?date=${date}`}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-[var(--color-teal)] px-4 text-sm font-semibold text-[var(--color-teal)]"
          >
            Record another game
          </Link>
        )}
      </header>

      {/* One game already says who won it. */}
      {night.sessions.length > 1 && (
        <section className="neon-panel neon-panel-hot rounded-3xl p-5">
          <h2 className="text-sm font-bold text-[var(--color-amber)]">
            {leaders.length > 0 ? "Most wins that night" : "Played together"}
          </h2>
          {leaders.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
              {leaders.map((p) => (
                <li key={p.id}>
                  <Link href={`/players/${p.id}`} className="flex items-center gap-3">
                    <Avatar name={p.name} color={p.color} size="lg" />
                    <span>
                      <span className="block font-[family-name:var(--font-display)] text-2xl">
                        {p.name}
                      </span>
                      <span className="block text-sm font-bold text-[var(--color-amber)]">
                        {summary.mostWins} {summary.mostWins === 1 ? "win" : "wins"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {summary.coopPlayed > 0 && (
            <p className="mt-3 text-sm text-[var(--color-ink-soft)]">
              Co-op: won {summary.coopWon} of {summary.coopPlayed}.
            </p>
          )}
        </section>
      )}

      {night.sessions.length === 0 ? (
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
          <p className="text-[var(--color-ink-soft)]">
            Nothing recorded for this date yet.
          </p>
          <Link
            href={`/play?date=${date}`}
            className="mt-4 inline-flex h-12 items-center rounded-xl bg-[var(--color-teal)] px-5 font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
          >
            Record a game
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {night.sessions.map((session) => {
            const result = describeResult(session.outcomeMode, session.players);
            return (
              <li key={session.id}>
                <Link
                  href={`/history/${session.id}`}
                  className="block rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] px-4 py-4 hover:border-[var(--color-teal)]/40 transition"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-lg truncate flex items-center gap-2">
                        <span className="truncate">{session.gameNameSnapshot}</span>
                        <OutcomeBadge
                          mode={session.outcomeMode}
                          coopWon={session.players.some((p) => p.isWinner)}
                        />
                      </p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {format(session.playedAt, "h:mm a")}
                      </p>
                      {result && session.outcomeMode !== "coop" ? (
                        <ResultFaces
                          className="mt-1"
                          mode={session.outcomeMode}
                          teamLabel={winningTeamLabel(session)}
                          winners={session.players
                            .filter((p) => p.isWinner)
                            .map((p) => ({
                              id: p.memberId,
                              name: p.memberNameSnapshot,
                              color: p.member.avatarColor,
                            }))}
                        />
                      ) : null}
                      {session.highlightNote ? (
                        <p className="mt-2 text-sm text-[var(--color-ink-soft)] line-clamp-2">
                          {session.highlightNote}
                        </p>
                      ) : null}
                    </div>
                    <PlayerStack
                      players={session.players.map((p) => ({
                        id: p.id,
                        name: p.memberNameSnapshot,
                        color: p.member.avatarColor,
                        isWinner: p.isWinner,
                      }))}
                    />
                  </div>
                  {session.highlightImageKey ? (
                    <div className="mt-3 relative w-full aspect-[21/9] rounded-2xl overflow-hidden border border-[var(--color-border)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/media/${session.highlightImageKey
                          .split("/")
                          .map(encodeURIComponent)
                          .join("/")}`}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
