type Slice = {
  label: string;
  value: number;
  color: string;
};

const FALLBACK_COLORS = [
  "#39ff14",
  "#ff2bd6",
  "#2de2e6",
  "#ff6b35",
  "#facc15",
  "#a78bfa",
  "#34d399",
  "#fb7185",
  "#60a5fa",
  "#f472b6",
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function PieChart({
  title,
  slices,
  emptyLabel = "No data yet.",
}: {
  title: string;
  slices: Slice[];
  emptyLabel?: string;
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = 78;

  let angle = 0;
  const paths =
    total === 0
      ? []
      : slices
          .filter((s) => s.value > 0)
          .map((slice, index) => {
            const sweep = (slice.value / total) * 360;
            const start = angle;
            const end = angle + sweep;
            angle = end;
            const color =
              slice.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length]!;
            if (sweep >= 359.999) {
              return {
                key: slice.label,
                d: `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`,
                color,
                label: slice.label,
                value: slice.value,
              };
            }
            return {
              key: slice.label,
              d: arcPath(cx, cy, r, start, end),
              color,
              label: slice.label,
              value: slice.value,
            };
          });

  return (
    <section className="neon-panel rounded-3xl p-5">
      <h2 className="font-[family-name:var(--font-display)] text-2xl mb-4">
        {title}
      </h2>
      {total === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">{emptyLabel}</p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="shrink-0"
            role="img"
            aria-label={title}
          >
            {paths.map((p) => (
              <path key={p.key} d={p.d} fill={p.color} stroke="none" />
            ))}
          </svg>
          <ul className="space-y-2 w-full">
            {paths.map((p) => (
              <li
                key={p.key}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="truncate font-medium">{p.label}</span>
                </span>
                <span className="tabular-nums text-[var(--color-muted)]">
                  {p.value} · {Math.round((p.value / total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
