import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { formatWinPct } from "@/lib/utils";
import type { MemberStats } from "@/lib/stats";

export function Leaderboard({
  title,
  subtitle,
  rows,
  metric,
  accent = "lime",
}: {
  title: string;
  subtitle?: string;
  rows: MemberStats[];
  metric: "wins" | "winPct" | "played" | "streak";
  accent?: "lime" | "pink" | "cyan";
}) {
  const accentClass =
    accent === "pink"
      ? "text-[var(--color-amber)]"
      : accent === "cyan"
        ? "text-[var(--color-cyan)]"
        : "text-[var(--color-teal)]";

  return (
    <section className="neon-panel rounded-3xl p-5">
      <div className="mb-4">
        <h3
          className={`font-[family-name:var(--font-display)] text-xl ${accentClass}`}
        >
          {title}
        </h3>
        {subtitle && (
          <p className="text-sm text-[var(--color-muted)] mt-0.5">{subtitle}</p>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">No rankings yet — keep playing.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row, index) => (
            <li key={row.memberId}>
              <Link
                href={`/players/${row.memberId}`}
                className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/5 transition"
              >
                <span
                  className={`rank-badge w-6 text-sm tabular-nums ${
                    index === 0 ? accentClass : "text-[var(--color-muted)]"
                  }`}
                >
                  #{index + 1}
                </span>
                <Avatar
                  name={row.displayName}
                  color={row.avatarColor}
                  size="sm"
                />
                <span className="flex-1 font-semibold truncate">
                  {row.displayName}
                </span>
                <span className={`text-sm tabular-nums font-bold ${accentClass}`}>
                  {metric === "wins" && `${row.wins} wins`}
                  {metric === "winPct" &&
                    `${formatWinPct(row.wins, row.played)}`}
                  {metric === "played" && `${row.played} games`}
                  {metric === "streak" && `${row.currentStreak} streak`}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
