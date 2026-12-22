import { deviceLocale } from '@/i18n';

const pad = (n: number) => String(n).padStart(2, '0');

/** This month on the phone, "2026-12". */
export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

/** ("2026-12", 1) → "2027-01". */
export function shiftMonthKey(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** "2026-12" → "December 2026" in the device language. */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Intl.DateTimeFormat(deviceLocale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 15)),
  );
}

/** "2026-12-05" → "5 Dec". */
export function dayLabel(date: string): string {
  return new Intl.DateTimeFormat(deviceLocale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

/** Whole percent change from `before` to `now`. Null when there is nothing to compare with. */
export function percentChange(now: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((now - before) * 100) / before);
}

/**
 * Category bars: the biggest `max − 1` categories, and the rest folded into one "Other" row,
 * so the chart never needs more than `max` rows. Negative totals (more refunds than spending) are left out.
 */
export function topCategories<T extends { categoryId: string; totalMinor: number }>(
  rows: T[],
  max = 7,
): { categoryId: string | null; totalMinor: number }[] {
  const positive = rows.filter((r) => r.totalMinor > 0).sort((a, b) => b.totalMinor - a.totalMinor);
  if (positive.length <= max) return positive.map((r) => ({ categoryId: r.categoryId, totalMinor: r.totalMinor }));
  const top = positive.slice(0, max - 1).map((r) => ({ categoryId: r.categoryId as string | null, totalMinor: r.totalMinor }));
  const rest = positive.slice(max - 1).reduce((sum, r) => sum + r.totalMinor, 0);
  return [...top, { categoryId: null, totalMinor: rest }];
}
