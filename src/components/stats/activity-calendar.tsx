import { format, parseISO } from "date-fns";

export function ActivityCalendar({
  days,
}: {
  days: { dateKey: string; count: number }[];
}) {
  const max = Math.max(...days.map((d) => d.count), 0);

  return (
    <div className="overflow-x-auto">
      <div
        className="grid gap-1.5 w-max"
        style={{
          gridTemplateRows: "repeat(7, minmax(0, 1fr))",
          gridAutoFlow: "column",
          gridAutoColumns: "12px",
        }}
      >
        {days.map((day) => {
          const intensity =
            day.count === 0 || max === 0
              ? 0
              : Math.max(0.22, day.count / max);
          return (
            <div
              key={day.dateKey}
              title={`${format(parseISO(day.dateKey), "MMM d")}: ${day.count} game${day.count === 1 ? "" : "s"}`}
              className="h-3 w-3 rounded-[3px] border border-white/5"
              style={{
                backgroundColor:
                  day.count === 0
                    ? "rgba(255,255,255,0.04)"
                    : `color-mix(in srgb, var(--color-teal) ${Math.round(intensity * 100)}%, transparent)`,
              }}
            />
          );
        })}
      </div>
      <p className="mt-3 text-xs text-[var(--color-muted)]">
        Last 12 weeks · darker means more games that night
      </p>
    </div>
  );
}
