import { format, parseISO } from "date-fns";
import type { CalendarDay } from "@/lib/calendar";

/** Fill and text for a day, by its level (0 to 4). */
export function dayColors(level: number) {
  return level === 0
    ? undefined
    : {
        backgroundColor: `var(--color-day-${level})`,
        color: `var(--color-on-day-${level})`,
      };
}

/** "Friday, December 4, 2026: 3 games" */
export function dayLabel(day: CalendarDay) {
  return `${format(parseISO(day.dateKey), "EEEE, MMMM d, yyyy")}: ${day.count} game${day.count === 1 ? "" : "s"}`;
}
