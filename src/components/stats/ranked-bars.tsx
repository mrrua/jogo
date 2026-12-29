type Row = {
  label: string;
  value: number;
  /** Optional bar color, e.g. a player's avatar color. */
  color?: string;
};

/**
 * Sorted horizontal bars. Bars share one scale, so close values are easy to
 * compare, unlike pie slices.
 */
export function RankedBars({
  title,
  subtitle,
  rows,
  unit,
}: {
  title: string;
  subtitle?: string;
  rows: Row[];
  /** Singular noun, e.g. "game". Plural is added when the value isn't 1. */
  unit: string;
}) {
  const sorted = rows
    .filter((row) => row.value > 0)
    .slice()
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const max = Math.max(...sorted.map((row) => row.value), 1);

  return (
    <section className="neon-panel rounded-3xl p-5">
      <div className="mb-4">
        <h2 className="font-[family-name:var(--font-display)] text-2xl">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-[var(--color-muted)]">{subtitle}</p>
        )}
      </div>
      {sorted.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">Co-op games aren’t counted here.</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((row) => (
            <li key={row.label}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className="min-w-0 break-words font-semibold">{row.label}</span>
                <span className="shrink-0 text-sm tabular-nums text-[var(--color-muted)]">
                  {row.value} {row.value === 1 ? unit : `${unit}s`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--color-tint)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--color-cyan)] to-[var(--color-teal)]"
                  style={{
                    width: `${(row.value / max) * 100}%`,
                    background: row.color ?? undefined,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
