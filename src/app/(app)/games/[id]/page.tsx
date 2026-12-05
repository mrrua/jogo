import Link from "next/link";
import { describeResult } from "@/lib/outcome";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { Avatar } from "@/components/ui/avatar";
import { prisma } from "@/lib/db";
import { requireGroupAccess } from "@/lib/session";
import { getGameStats } from "@/lib/stats";
import { formatWinPct } from "@/lib/utils";

export const metadata = { title: "Game" };

export default async function GameDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { group } = await requireGroupAccess();

  const game = await prisma.game.findUnique({ where: { id } });
  if (!game) notFound();

  const stats = await getGameStats(group.id, game.id);
  const memberIds = stats.breakdown.map((b) => b.memberId);
  const members =
    memberIds.length === 0
      ? []
      : await prisma.member.findMany({
          where: { id: { in: memberIds } },
          select: { id: true, avatarColor: true, displayName: true },
        });
  const colorById = new Map(members.map((m) => [m.id, m.avatarColor]));

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          href="/games"
          className="text-sm font-medium text-[var(--color-teal)]"
        >
          ← Games
        </Link>
        <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl tracking-tight">
          {game.name}
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {game.category}
          {game.minPlayers || game.maxPlayers
            ? ` · ${game.minPlayers ?? "?"}-${game.maxPlayers ?? "?"} players`
            : ""}
        </p>
        {game.description && (
          <p className="mt-3 text-[var(--color-ink-soft)]">{game.description}</p>
        )}
      </div>

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-4 shadow-[var(--glow-lime)]">
          <p className="text-xs font-bold uppercase tracking-wide opacity-70">
            Played
          </p>
          <p className="stat-number text-3xl mt-1">{stats.timesPlayed}</p>
        </div>
        {stats.isCoopOnly ? (
        <div className="col-span-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">Co-op record</p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl">
            <span className="text-[var(--color-teal)]">{stats.coop.wins} won</span>
            <span className="text-[var(--color-muted)]"> · </span>
            {stats.coop.played - stats.coop.wins} lost
          </p>
        </div>
        ) : (
        <div className="col-span-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">
            Top winner{stats.topWinners.length > 1 ? "s" : ""}
            {stats.coop.played > 0
              ? ` · co-op ${stats.coop.wins}–${stats.coop.played - stats.coop.wins}`
              : ""}
          </p>
          {stats.topWinners.length > 0 ? (
            <p className="mt-1 font-[family-name:var(--font-display)] text-2xl">
              {stats.topWinners.map((w) => w.name).join(" · ")}{" "}
              <span className="text-base text-[var(--color-muted)] font-sans">
                ({stats.topWinners[0]!.wins})
              </span>
            </p>
          ) : (
            <p className="mt-1 text-[var(--color-muted)]">No plays yet</p>
          )}
        </div>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Group standings
        </h2>
        {stats.breakdown.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Record a session of {game.name} to see standings.
          </p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.breakdown.map((row) => (
              <li key={row.memberId}>
                <Link
                  href={`/players/${row.memberId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={row.name}
                      color={colorById.get(row.memberId) ?? "#39ff14"}
                    />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{row.name}</p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {stats.isCoopOnly
                          ? `${row.played} co-op game${row.played === 1 ? "" : "s"}`
                          : `${row.wins} wins · ${formatWinPct(row.wins, row.played)}`}
                        {row.avgScore != null
                          ? ` · avg ${row.avgScore.toFixed(1)}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm tabular-nums text-[var(--color-muted)]">
                    {row.played}×
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Recent plays
        </h2>
        {stats.recent.length === 0 ? (
          <p className="text-[var(--color-muted)]">No sessions yet.</p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.recent.map((session) => {
              const result = describeResult(session.outcomeMode, session.players);
              return (
                <li key={session.id}>
                  <Link
                    href={`/history/${session.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.04]"
                  >
                    <div>
                      <p className="font-medium">
                        {format(session.playedAt, "MMM d, yyyy")}
                      </p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {session.players.length} players
                        {result ? ` · ${result}` : ""}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-[var(--color-teal)]">
                      View
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div>
        <Link
          href="/play"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
        >
          Record a play
        </Link>
      </div>
    </div>
  );
}
