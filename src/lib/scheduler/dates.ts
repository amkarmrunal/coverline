import type { Weekday } from "@/lib/data/types";

/**
 * All date helpers operate on YYYY-MM-DD strings using UTC to avoid
 * local-timezone drift or DST off-by-one bugs.
 */

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const weekdayCache = new Map<string, Weekday>();
const addDaysCache = new Map<string, string>();

export function getWeekday(dateStr: string): Weekday {
  const cached = weekdayCache.get(dateStr);
  if (cached !== undefined) return cached;
  const wd = parseISODate(dateStr).getUTCDay() as Weekday;
  weekdayCache.set(dateStr, wd);
  return wd;
}

export function addDays(dateStr: string, days: number): string {
  const key = `${dateStr}:${days}`;
  const cached = addDaysCache.get(key);
  if (cached !== undefined) return cached;
  const dt = parseISODate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  const res = formatISODate(dt);
  addDaysCache.set(key, res);
  return res;
}

export function getDaysInMonth(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const days: string[] = [];
  const cursor = new Date(Date.UTC(y, m - 1, 1));
  while (cursor.getUTCMonth() === m - 1) {
    days.push(formatISODate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/**
 * Returns the Monday (YYYY-MM-DD) of the ISO week containing dateStr.
 */
export function getWeekStartMonday(dateStr: string): string {
  const wd = getWeekday(dateStr); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diff = wd === 0 ? -6 : 1 - wd;
  return addDays(dateStr, diff);
}

/**
 * Groups dates into Monday–Sunday weeks, keyed by Monday YYYY-MM-DD.
 * Keys are returned in ascending chronological order.
 */
export function groupByMondayWeek(dates: string[]): Map<string, string[]> {
  const sorted = [...dates].sort();
  const weeks = new Map<string, string[]>();
  for (const d of sorted) {
    const monday = getWeekStartMonday(d);
    const list = weeks.get(monday) ?? [];
    list.push(d);
    weeks.set(monday, list);
  }
  return weeks;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Returns true if the employee shift fully covers the process window.
 */
export function shiftCoversWindow(
  shiftStart: string,
  shiftEnd: string,
  windowStart: string,
  windowEnd: string
): boolean {
  return (
    timeToMinutes(shiftStart) <= timeToMinutes(windowStart) &&
    timeToMinutes(shiftEnd) >= timeToMinutes(windowEnd)
  );
}

/**
 * Formats YYYY-MM-DD into a compact plain-English date like "26 Jan".
 */
const SHORT_MONTHS = [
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

export function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${d} ${SHORT_MONTHS[m - 1] ?? ""}`;
}
