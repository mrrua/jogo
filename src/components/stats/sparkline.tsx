/** Tiny line chart for a rating history, oldest first. */
export function Sparkline({
  values,
  width = 240,
  height = 48,
  label,
}: {
  values: number[];
  width?: number;
  height?: number;
  label: string;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const points = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (v - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });
  const d = points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const [lx, ly] = points[points.length - 1]!;
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-12 w-full"
        role="img"
        aria-label={label}
        preserveAspectRatio="none"
      >
        <path
          d={d}
          fill="none"
          stroke="var(--color-teal)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* Outside the stretched drawing, so it stays round. */}
      <span
        aria-hidden
        className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-teal)]"
        style={{ left: `${(lx / width) * 100}%`, top: `${(ly / height) * 100}%` }}
      />
    </div>
  );
}
