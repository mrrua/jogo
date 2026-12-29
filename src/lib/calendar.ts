/**
 * YYYY-MM-DD of a game time.
 *
 * Time convention: Play sends the wall-clock time the player typed (no zone),
 * the server stores it as that clock time, and pages read it back the same way
 * on the server. Days, nights, and streaks therefore follow the time players
 * entered, wherever they are. The server's zone is pinned to UTC (Dockerfile,
 * npm dev/start) so that stays true.
 */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type CalendarDay = {
  dateKey: string;
  count: number;
  /** False for padding cells outside the selected year */
  inYear: boolean;
};

/** How strongly a day is colored, 0 (no games) to 4 (the busiest). */
export function dayLevel(count: number, max: number) {
  return count <= 0 || max <= 0 ? 0 : Math.ceil((count / max) * 4);
}

/** GitHub-style contribution grid for a calendar year (Sun→Sat columns). */
export function buildYearCalendarDays(
  year: number,
  counts: Map<string, number> | Record<string, number>,
): CalendarDay[] {
  const get = (key: string) =>
    counts instanceof Map ? (counts.get(key) ?? 0) : (counts[key] ?? 0);

  const jan1 = new Date(year, 0, 1, 12, 0, 0, 0);
  const dec31 = new Date(year, 11, 31, 12, 0, 0, 0);

  // Start at Sunday on or before Jan 1
  const start = new Date(jan1);
  start.setDate(start.getDate() - start.getDay());

  // End at Saturday on or after Dec 31
  const end = new Date(dec31);
  end.setDate(end.getDate() + (6 - end.getDay()));

  const days: CalendarDay[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const cursor = new Date(d);
    const dateKey = localDateKey(cursor);
    const inYear = cursor.getFullYear() === year;
    days.push({
      dateKey,
      count: inYear ? get(dateKey) : 0,
      inYear,
    });
  }
  return days;
}
