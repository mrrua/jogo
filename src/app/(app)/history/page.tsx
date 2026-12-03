import Link from "next/link";
import { format } from "date-fns";
import { PlayerStack } from "@/components/history/player-stack";
import { prisma } from "@/lib/db";
import { requireFamilyAccess } from "@/lib/session";

export const metadata = { title: "History" };

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string; member?: string; from?: string; to?: string }>;
}) {
  const { family } = await requireFamilyAccess();
  const params = await searchParams;

  const [games, members, sessions] = await Promise.all([
    prisma.game.findMany({
      where: {
        sessions: { some: { familyId: family.id } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.familyMember.findMany({
      where: { familyId: family.id },
      orderBy: { displayName: "asc" },
    }),
    prisma.gameSession.findMany({
      where: {
        familyId: family.id,
        ...(params.game ? { gameId: params.game } : {}),
        ...(params.from || params.to
          ? {
              playedAt: {
                ...(params.from ? { gte: new Date(params.from) } : {}),
                ...(params.to ? { lte: new Date(`${params.to}T23:59:59`) } : {}),
              },
            }
          : {}),
        ...(params.member
          ? { players: { some: { familyMemberId: params.member } } }
          : {}),
      },
      include: {
        players: {
          include: {
            familyMember: { select: { avatarColor: true } },
          },
        },
      },
      orderBy: { playedAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Game history
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Look back at every night on the table (or couch).
        </p>
      </header>

      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Game</span>
          <select
            name="game"
            defaultValue={params.game ?? ""}
            className="mt-1 w-full h-10 rounded-xl border border-[var(--color-border)] px-2 bg-[var(--color-panel)]"
          >
            <option value="">All games</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Player</span>
          <select
            name="member"
            defaultValue={params.member ?? ""}
            className="mt-1 w-full h-10 rounded-xl border border-[var(--color-border)] px-2 bg-[var(--color-panel)]"
          >
            <option value="">Everyone</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">From</span>
          <input
            type="date"
            name="from"
            defaultValue={params.from ?? ""}
            className="mt-1 w-full h-10 rounded-xl border border-[var(--color-border)] px-2 bg-[var(--color-panel)]"
          />
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">To</span>
          <input
            type="date"
            name="to"
            defaultValue={params.to ?? ""}
            className="mt-1 w-full h-10 rounded-xl border border-[var(--color-border)] px-2 bg-[var(--color-panel)]"
          />
        </label>
        <div className="sm:col-span-2 lg:col-span-4">
          <button
            type="submit"
            className="h-10 rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
          >
            Apply filters
          </button>
        </div>
      </form>

      {sessions.length === 0 ? (
        <p className="text-[var(--color-muted)]">No sessions match these filters.</p>
      ) : (
        <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
          {sessions.map((session) => {
            const winner = session.players.find((p) => p.isWinner);
            return (
              <li key={session.id}>
                <Link
                  href={`/history/${session.id}`}
                  className="block px-4 py-4 hover:bg-white/[0.04]"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-medium text-lg truncate">
                        {session.gameNameSnapshot}
                      </p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {format(session.playedAt, "EEEE, MMM d · h:mm a")}
                      </p>
                      {winner && (
                        <p className="mt-1 text-sm font-semibold text-[var(--color-amber)]">
                          {winner.memberNameSnapshot} won
                        </p>
                      )}
                    </div>
                    <PlayerStack
                      players={session.players.map((p) => ({
                        id: p.id,
                        name: p.memberNameSnapshot,
                        color: p.familyMember.avatarColor,
                        isWinner: p.isWinner,
                      }))}
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
