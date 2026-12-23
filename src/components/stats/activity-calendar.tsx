import Link from "next/link";
import { format, parseISO } from "date-fns";
import type { CalendarDay } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { ScrollToLatest } from "@/components/stats/scroll-to-latest";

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

function cellColor(count: number, max: number) {
  if (count <= 0 || max <= 0) return "rgba(255,255,255,0.04)";
  const t = Math.max(0.22, count / max);
  return `color-mix(in srgb, var(--color-teal) ${Math.round(t * 100)}%, transparent)`;
}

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

      <ScrollToLatest>
        <div className="w-max">
          <div
            className="grid gap-1 mb-1 pl-6"
            style={{
              gridTemplateColumns: `repeat(${weekCount}, 12px)`,
            }}
          >
            {monthAtWeek.map((label, i) => (
              <div
                key={i}
                className="text-xs text-[var(--color-muted)] h-4 overflow-visible whitespace-nowrap"
              >
                {label ?? ""}
              </div>
            ))}
          </div>

          <div className="flex gap-1">
            <div className="flex flex-col gap-1 text-xs text-[var(--color-muted)] pr-1 w-5">
              <span className="h-3 leading-3" />
              <span className="h-3 leading-3">M</span>
              <span className="h-3 leading-3" />
              <span className="h-3 leading-3">W</span>
              <span className="h-3 leading-3" />
              <span className="h-3 leading-3">F</span>
              <span className="h-3 leading-3" />
            </div>
            <div
              className="grid gap-1"
              style={{
                gridTemplateRows: "repeat(7, 12px)",
                gridAutoFlow: "column",
                gridAutoColumns: "12px",
              }}
            >
              {days.map((day) => {
                const title = day.inYear
                  ? `${format(parseISO(day.dateKey), "MMM d, yyyy")}: ${day.count} game${day.count === 1 ? "" : "s"}`
                  : "";
                const style = {
                  backgroundColor: day.inYear
                    ? cellColor(day.count, max)
                    : "transparent",
                };
                const className = cn(
                  "h-3 w-3 rounded-[3px] border",
                  day.inYear
                    ? "border-[var(--color-divider)]"
                    : "border-transparent",
                  day.count > 0 &&
                    "hover:ring-1 hover:ring-[var(--color-cyan)] cursor-pointer",
                );

                if (day.count > 0 && day.inYear) {
                  return (
                    <Link
                      key={day.dateKey}
                      href={`/nights/${day.dateKey}`}
                      title={title}
                      data-game-day
                      className={className}
                      style={style}
                    />
                  );
                }

                return (
                  <div
                    key={day.dateKey}
                    title={title}
                    className={className}
                    style={style}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </ScrollToLatest>

      <div className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
        <span>Less</span>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <span
            key={t}
            className="h-3 w-3 rounded-[3px] border border-[var(--color-divider)]"
            style={{
              backgroundColor:
                t === 0
                  ? "rgba(255,255,255,0.04)"
                  : `color-mix(in srgb, var(--color-teal) ${Math.round(Math.max(0.22, t) * 100)}%, transparent)`,
            }}
          />
        ))}
        <span>More</span>
        <span className="ml-2">· click a day to open that night</span>
      </div>
    </div>
  );
}
