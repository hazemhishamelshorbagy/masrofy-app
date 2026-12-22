import { addDays, clampedDate, diffDays, parseDate, shiftMonth } from './dates';
import { type BillFrequency, FREQUENCY_MONTHS } from './plan';

type DueBill = { frequency: BillFrequency; dueDay: number; dueMonth: number | null; isActive: boolean };

/**
 * The next date (today or later) a bill is due. Monthly: the due day of this or next month.
 * Others repeat every 2, 3 or 12 months from their due month; without a due month we can't know (null).
 */
export function nextDueDate(bill: DueBill, today: string): string | null {
  if (!bill.isActive) return null;
  const step = FREQUENCY_MONTHS[bill.frequency];
  if (step > 1 && bill.dueMonth === null) return null;
  const { y, m } = parseDate(today);
  for (let i = 0; i <= 12; i++) {
    const month = shiftMonth(y, m, i);
    if (step > 1 && ((month.m - (bill.dueMonth ?? 1)) % step + step) % step !== 0) continue;
    const date = clampedDate(month.y, month.m, bill.dueDay);
    if (date >= today) return date;
  }
  return null;
}

/** Bills due in the next `days` days (today included), soonest first. */
export function upcomingBills<T extends DueBill>(bills: T[], today: string, days: number) {
  const last = addDays(today, days);
  return bills
    .map((bill) => ({ bill, dueDate: nextDueDate(bill, today) }))
    .filter((x): x is { bill: T; dueDate: string } => x.dueDate !== null && x.dueDate <= last)
    .map((x) => ({ ...x, inDays: diffDays(x.dueDate, today) }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
