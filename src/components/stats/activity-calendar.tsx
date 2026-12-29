import Link from "next/link";
import { parseISO } from "date-fns";
import { dayLevel, type CalendarDay } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { MonthCalendar } from "@/components/stats/month-calendar";
import { dayColors, dayLabel } from "@/components/stats/calendar-day";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function ActivityCalendar({
  days,
  year,
  years,
  basePath = "/reports",
  query = {},
}: {
  days: CalendarDay[];
  year: number;
  years: number[];
  basePath?: string;
  /** Extra query params to preserve (tab, from, to, …) */
  query?: Record<string, string | undefined>;
}) {
  const max = Math.max(0, ...days.map((d) => d.count));

  function hrefForYear(y: number) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v) params.set(k, v);
    }
    params.set("year", String(y));
    const qs = params.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  }

  // Month labels: first week column that contains day 1 of each month
  const weekCount = Math.ceil(days.length / 7);
  const monthAtWeek: (string | null)[] = Array.from(
    { length: weekCount },
    () => null,
  );
  for (let i = 0; i < days.length; i += 1) {
    const day = days[i]!;
    if (!day.inYear) continue;
    const d = parseISO(day.dateKey);
    if (d.getDate() === 1) {
      monthAtWeek[Math.floor(i / 7)] = MONTH_LABELS[d.getMonth()]!;
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {years.map((y) => (
          <Link
            key={y}
            href={hrefForYear(y)}
            scroll={false}
            aria-current={y === year ? "true" : undefined}
            className={cn(
              "inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-semibold border transition max-sm:min-h-11 max-sm:px-4",
              y === year
                ? "bg-[var(--color-teal)] border-[var(--color-teal)] text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
                : "border-[var(--color-border)] text-[var(--color-ink-soft)] hover:border-[var(--color-cyan)]/50",
            )}
          >
            {y}
          </Link>
        ))}
      </div>

      <div className="lg:hidden">
        <MonthCalendar key={year} days={days} max={max} />
      </div>

      {/* The whole year at once, where there's room for it. */}
      <div className="hidden grid-cols-[1.25rem_1fr] gap-x-1 text-xs text-[var(--color-muted)] lg:grid">
        <div
          aria-hidden
          className="col-start-2 mb-1 grid"
          style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(0, 1fr))` }}
        >
          {monthAtWeek.map((label, i) => (
            <span key={i} className="h-4 w-0 whitespace-nowrap">
              {label}
            </span>
          ))}
        </div>
        <div aria-hidden className="col-start-1 grid grid-rows-7 items-center">
          {["", "M", "", "W", "", "F", ""].map((label, i) => (
            <span key={i}>{label}</span>
          ))}
        </div>
        <div
          className="grid grid-flow-col grid-rows-7"
          style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(0, 1fr))` }}
        >
          {days.map((day) => {
            if (!day.inYear) return <span key={day.dateKey} />;
            const cell = (
              <span
                className={cn(
                  "block aspect-square rounded-[3px]",
                  day.count === 0
                    ? "bg-[var(--color-tint)]"
                    : "group-hover:ring-2 group-hover:ring-[var(--color-cyan)] group-focus-visible:ring-2 group-focus-visible:ring-[var(--color-cyan)]",
                )}
                style={dayColors(dayLevel(day.count, max))}
              />
            );
            // The gaps between squares belong to the links, so they're easier to hit.
            return day.count > 0 ? (
              <Link
                key={day.dateKey}
                href={`/nights/${day.dateKey}`}
                title={dayLabel(day)}
                aria-label={dayLabel(day)}
                className="group p-0.5 outline-none"
              >
                {cell}
              </Link>
            ) : (
              <span key={day.dateKey} title={dayLabel(day)} className="p-0.5">
                {cell}
              </span>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-muted)]">
        <span>Fewer</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className="h-3 w-3 rounded-[3px] bg-[var(--color-tint)]"
            style={dayColors(level)}
          />
        ))}
        <span>More</span>
        <span className="sm:ml-2">Pick a day to open that night.</span>
      </div>
    </div>
  );
}
