import Link from "next/link";
import { PieChart } from "@/components/stats/pie-chart";
import { requireFamilyAccess } from "@/lib/session";
import { getReportStats } from "@/lib/stats";
import { formatWinPct } from "@/lib/utils";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const { family } = await requireFamilyAccess();
  const report = await getReportStats(family.id);

  const winsSlices = report.memberBreakdown.map((m) => ({
    label: m.displayName,
    value: m.wins,
    color: m.avatarColor,
  }));

  const playedSlices = report.memberBreakdown.map((m) => ({
    label: m.displayName,
    value: m.played,
    color: m.avatarColor,
  }));

  const gameSlices = report.gameBreakdown.map((g, index) => ({
    label: g.name,
    value: g.count,
    color: "",
    _i: index,
  }));

  const maxWinPct = Math.max(...report.memberBreakdown.map((m) => m.winPct), 0);

  return (
    <div className="space-y-10">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
          {family.name}
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Reports
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          A deeper cut of who’s playing, winning, and owning the table.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl bg-[var(--color-teal)] text-[var(--color-on-primary)] p-5 shadow-[var(--glow-lime)]">
          <p className="text-sm font-bold uppercase tracking-wide opacity-70">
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
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <PieChart title="Wins by member" slices={winsSlices} />
        <PieChart title="Games played by member" slices={playedSlices} />
      </section>

      <PieChart
        title="Plays by game"
        slices={gameSlices.map(({ label, value }) => ({
          label,
          value,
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
              .map((m) => (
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
                        {formatWinPct(m.wins, m.played)} · {m.wins}/{m.played}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/5 overflow-hidden">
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
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
