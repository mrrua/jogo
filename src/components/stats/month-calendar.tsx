"use client";

import Link from "next/link";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { ChevronDown } from "@/components/ui/icons";
import { dayColors, dayLabel } from "@/components/stats/calendar-day";
import { dayLevel, type CalendarDay } from "@/lib/calendar";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * One month at a time, with days big enough for a thumb. Opens on the latest
 * month with games. `days` covers one year; key this by year.
 */
export function MonthCalendar({
  days,
  max,
}: {
  days: CalendarDay[];
  /** Most games on one day that year, so colors match across months. */
  max: number;
}) {
  const inYear = days.filter((d) => d.inYear);
  const monthOf = (d: CalendarDay) => Number(d.dateKey.slice(5, 7)) - 1;
  const [month, setMonth] = useState(() => {
    const latest = inYear.findLast((d) => d.count > 0);
    return latest ? monthOf(latest) : 0;
  });
  const shown = inYear.filter((d) => monthOf(d) === month);
  const first = parseISO(shown[0]!.dateKey);
  const nights = shown.filter((d) => d.count > 0).length;

  const step = (by: 1 | -1, label: string) => (
    <button
      type="button"
      aria-label={label}
      disabled={month + by < 0 || month + by > 11}
      onClick={() => setMonth(month + by)}
      className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-ink-soft)] focus-visible:outline-2 focus-visible:outline-[var(--color-cyan)] disabled:opacity-40"
    >
      <ChevronDown className={by < 0 ? "h-4 w-4 rotate-90" : "h-4 w-4 -rotate-90"} />
    </button>
  );

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-2 flex items-center justify-between gap-3">
        {step(-1, "Previous month")}
        <p aria-live="polite" className="text-center">
          <span className="block font-semibold">{format(first, "MMMM yyyy")}</span>
          <span className="block text-xs text-[var(--color-muted)]">
            {nights === 0
              ? "No games"
              : `${nights} night${nights === 1 ? "" : "s"} with games`}
          </span>
        </p>
        {step(1, "Next month")}
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((day) => (
          <span key={day} aria-hidden className="py-1 text-xs text-[var(--color-muted)]">
            {day}
          </span>
        ))}
        {shown.map((day, i) => {
          const date = i + 1;
          const style = i === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined;
          if (day.count === 0) {
            return (
              <span
                key={day.dateKey}
                aria-hidden
                style={style}
                className="flex h-11 items-center justify-center text-sm tabular-nums text-[var(--color-muted)]"
              >
                {date}
              </span>
            );
          }
          return (
            <Link
              key={day.dateKey}
              href={`/nights/${day.dateKey}`}
              aria-label={dayLabel(day)}
              style={style}
              className="group flex h-11 items-stretch p-0.5 text-sm font-bold tabular-nums outline-none"
            >
              <span
                className="flex flex-1 items-center justify-center rounded-lg group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-[var(--color-cyan)]"
                style={dayColors(dayLevel(day.count, max))}
              >
                {date}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
