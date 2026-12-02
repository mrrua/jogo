import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { EditMemberForm } from "@/components/family/edit-member-form";
import { Avatar } from "@/components/ui/avatar";
import { requireFamilyAccess } from "@/lib/session";
import { getPlayerStats } from "@/lib/stats";
import { formatWinPct } from "@/lib/utils";

export const metadata = { title: "Player" };

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { family, isOwner } = await requireFamilyAccess();
  const stats = await getPlayerStats(id);

  if (!stats || stats.member.familyId !== family.id) notFound();

  const retired = Boolean(stats.member.retiredAt);
  const isPrimaryMember = stats.member.userId === family.ownerUserId;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          href="/members"
          className="text-sm font-medium text-[var(--color-teal)]"
        >
          ← Members
        </Link>
        <div className="mt-4 flex items-center gap-4">
          <Avatar
            name={stats.member.displayName}
            color={stats.member.avatarColor}
            size="lg"
          />
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
              {stats.member.displayName}
            </h1>
            <p className="text-[var(--color-muted)]">
              {stats.wins} wins · {formatWinPct(stats.wins, stats.played)} ·{" "}
              {stats.played} games
              {stats.currentStreak > 0
                ? ` · ${stats.currentStreak}-game streak`
                : ""}
              {retired ? " · retired" : ""}
            </p>
          </div>
        </div>
      </div>

      {isOwner && (
        <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
            Edit member
          </h2>
          <EditMemberForm
            member={{
              id: stats.member.id,
              displayName: stats.member.displayName,
              email: stats.member.email,
              avatarColor: stats.member.avatarColor,
              role: stats.member.role,
              userId: stats.member.userId,
              retiredAt: stats.member.retiredAt,
            }}
            gamesPlayed={stats.played}
            canEditEmail={!isPrimaryMember && stats.member.role !== "owner"}
            isPrimaryMember={isPrimaryMember}
          />
        </section>
      )}

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-4 shadow-[var(--glow-lime)]">
          <p className="text-xs font-bold uppercase tracking-wide opacity-70">Wins</p>
          <p className="stat-number text-3xl mt-1">{stats.wins}</p>
        </div>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">Win %</p>
          <p className="stat-number text-3xl mt-1">
            {formatWinPct(stats.wins, stats.played)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <p className="text-xs text-[var(--color-muted)]">Played</p>
          <p className="stat-number text-3xl mt-1">{stats.played}</p>
        </div>
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Most played
        </h2>
        {stats.mostFrequent.length === 0 ? (
          <p className="text-[var(--color-muted)]">No games yet.</p>
        ) : (
          <ul className="space-y-2">
            {stats.mostFrequent.map((game) => (
              <li key={game.gameId}>
                <Link
                  href={`/games/${game.gameId}`}
                  className="flex justify-between rounded-xl bg-[var(--color-panel)] border border-[var(--color-border)] px-4 py-3 hover:border-[var(--color-teal)]/50"
                >
                  <span className="font-medium">{game.name}</span>
                  <span className="text-sm text-[var(--color-muted)]">
                    {game.wins}/{game.played} wins
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Best games
        </h2>
        {stats.bestGames.length === 0 ? (
          <p className="text-[var(--color-muted)]">
            Needs at least 2 plays in a game to rank.
          </p>
        ) : (
          <ul className="space-y-2">
            {stats.bestGames.map((game) => (
              <li key={game.gameId}>
                <Link
                  href={`/games/${game.gameId}`}
                  className="flex justify-between rounded-xl bg-[var(--color-panel)] border border-[var(--color-border)] px-4 py-3 hover:border-[var(--color-teal)]/50"
                >
                  <span className="font-medium">{game.name}</span>
                  <span className="text-sm text-[var(--color-muted)]">
                    {formatWinPct(game.wins, game.played)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
          Recent results
        </h2>
        {stats.recent.length === 0 ? (
          <p className="text-[var(--color-muted)]">No results yet.</p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {stats.recent.map((row) => (
              <li key={row.sessionId}>
                <Link
                  href={`/history/${row.sessionId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.04]"
                >
                  <div>
                    <p className="font-medium">{row.gameName}</p>
                    <p className="text-sm text-[var(--color-muted)]">
                      {format(row.playedAt, "MMM d, yyyy")}
                      {row.score != null ? ` · score ${row.score}` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-medium ${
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
  );
}
