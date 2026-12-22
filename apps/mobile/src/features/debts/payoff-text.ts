import { monthLabel, shiftMonthKey } from '@/features/analytics/month';

/** "N months from now" as a month name: 0 → this month. */
export function monthAfter(months: number, from = new Date()): string {
  const start = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}`;
  return monthLabel(shiftMonthKey(start, months));
}
