/**
 * Calendar-date helpers on plain "YYYY-MM-DD" strings (no time, no time zone).
 * Internally a date is a "day number": days since 1970-01-01, so adding days is simple math.
 */

const DAY_MS = 86_400_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export type DateParts = { y: number; m: number; d: number };

export function parseDate(date: string): DateParts {
  const match = DATE_PATTERN.exec(date);
  if (!match) throw new Error(`Invalid date: ${date}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

const pad = (n: number, size = 2) => String(n).padStart(size, '0');

export function formatDate({ y, m, d }: DateParts): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export function toDayNumber(date: string): number {
  const { y, m, d } = parseDate(date);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

export function fromDayNumber(day: number): string {
  const dt = new Date(day * DAY_MS);
  return formatDate({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() });
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Whole days from `from` to `to` (to − from). */
export function diffDays(to: string, from: string): number {
  return toDayNumber(to) - toDayNumber(from);
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 0 = Sunday … 5 = Friday, 6 = Saturday. */
export function weekday(date: string): number {
  return new Date(toDayNumber(date) * DAY_MS).getUTCDay();
}

/** Move a year/month by n months: (2026, 12) + 1 → (2027, 1). */
export function shiftMonth(y: number, m: number, n: number): { y: number; m: number } {
  const index = y * 12 + (m - 1) + n;
  return { y: Math.floor(index / 12), m: (index % 12) + 1 };
}

/** "2026-12" */
export function monthKey(date: string): string {
  return date.slice(0, 7);
}

/** Months between two "YYYY-MM" keys (to − from). */
export function diffMonths(to: string, from: string): number {
  const [ty, tm] = to.split('-').map(Number) as [number, number];
  const [fy, fm] = from.split('-').map(Number) as [number, number];
  return (ty - fy) * 12 + (tm - fm);
}

/** Day `day` of a month, moved to the last day when the month is shorter (31 → 28 in February). */
export function clampedDate(y: number, m: number, day: number): string {
  return formatDate({ y, m, d: Math.min(day, daysInMonth(y, m)) });
}

/** The calendar date of an instant in a time zone, e.g. Egypt: ("2026-12-20T23:30:00Z", "Africa/Cairo") → "2026-12-21". */
export function dateInZone(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(instant)
    .reduce<Record<string, string>>((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}
