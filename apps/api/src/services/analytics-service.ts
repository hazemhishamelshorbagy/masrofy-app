import {
  addDays,
  type CurrencyCode,
  dateInZone,
  daysInMonth,
  monthRangeInZone,
  shiftMonth,
  type SpendingAnalytics,
} from '@masrofy/shared';

import { toNumberOrNull } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE, type Clock } from '../lib/time';

const pad = (n: number) => String(n).padStart(2, '0');
const monthOf = (y: number, m: number) => `${y}-${pad(m)}`;
export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const p = shiftMonth(y, m, -1);
  return monthOf(p.y, p.m);
}

/** One spending row: an expense, or a refund (negative). Amounts in the base currency. */
type SpendRow = { date: string; categoryId: string; amountMinor: number; isRefund: boolean };

export function createAnalyticsService(prisma: PrismaClient, clock: Clock) {
  const thisMonth = () => dateInZone(clock(), APP_TIME_ZONE).slice(0, 7);

  /** All spending (everyday + bills) in these months, net of refunds, by Egypt calendar day. */
  async function spendRows(userId: string, fromMonth: string, toMonth: string): Promise<SpendRow[]> {
    const start = monthRangeInZone(fromMonth, APP_TIME_ZONE).start;
    const end = monthRangeInZone(toMonth, APP_TIME_ZONE).end;
    const txs = await prisma.transaction.findMany({
      where: { userId, type: { in: ['expense', 'refund'] }, occurredAt: { gte: start, lt: end } },
      select: { type: true, categoryId: true, baseAmountMinor: true, occurredAt: true },
    });
    const rows: SpendRow[] = [];
    for (const t of txs) {
      const amount = toNumberOrNull(t.baseAmountMinor);
      if (amount === null || !t.categoryId) continue;
      const isRefund = t.type === 'refund';
      rows.push({
        date: dateInZone(t.occurredAt, APP_TIME_ZONE),
        categoryId: t.categoryId,
        amountMinor: isRefund ? -amount : amount,
        isRefund,
      });
    }
    return rows;
  }

  /** Total and per-category spending of one month (used by budgets). */
  async function monthSpending(userId: string, month: string) {
    const byCategory = new Map<string, number>();
    let total = 0;
    for (const r of await spendRows(userId, month, month)) {
      total += r.amountMinor;
      byCategory.set(r.categoryId, (byCategory.get(r.categoryId) ?? 0) + r.amountMinor);
    }
    return { totalMinor: total, byCategory };
  }

  return {
    thisMonth,
    monthSpending,

    async spending(userId: string, month = thisMonth()): Promise<SpendingAnalytics> {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      const prev = previousMonth(month);
      const rows = await spendRows(userId, prev, month);

      // Compare like with like: on 21 Dec, 1–21 Dec against 1–21 Nov.
      const today = dateInZone(clock(), APP_TIME_ZONE);
      const [py, pm] = prev.split('-').map(Number) as [number, number];
      const sameDaysEnd =
        month === today.slice(0, 7) ? Math.min(Number(today.slice(8)), daysInMonth(py, pm)) : daysInMonth(py, pm);

      let total = 0;
      let previousTotal = 0;
      let previousSameDays = 0;
      const byCategory = new Map<string, { totalMinor: number; count: number }>();
      const daily = new Map<string, number>();
      for (const r of rows) {
        if (r.date.startsWith(prev)) {
          previousTotal += r.amountMinor;
          if (Number(r.date.slice(8)) <= sameDaysEnd) previousSameDays += r.amountMinor;
          continue;
        }
        total += r.amountMinor;
        const c = byCategory.get(r.categoryId) ?? { totalMinor: 0, count: 0 };
        c.totalMinor += r.amountMinor;
        if (!r.isRefund) c.count += 1;
        byCategory.set(r.categoryId, c);
        daily.set(r.date, (daily.get(r.date) ?? 0) + r.amountMinor);
      }

      const { start, end } = monthRangeInZone(month, APP_TIME_ZONE);
      const income = await prisma.transaction.aggregate({
        where: { userId, type: 'income', occurredAt: { gte: start, lt: end } },
        _sum: { baseAmountMinor: true },
      });

      const [y, m] = month.split('-').map(Number) as [number, number];
      const days: SpendingAnalytics['daily'] = [];
      for (let d = `${month}-01`, i = 0; i < daysInMonth(y, m); i++, d = addDays(d, 1)) {
        days.push({ date: d, totalMinor: daily.get(d) ?? 0 });
      }

      return {
        month,
        baseCurrency: user.baseCurrency as CurrencyCode,
        totalMinor: total,
        previousSameDaysMinor: previousSameDays,
        previousTotalMinor: previousTotal,
        incomeMinor: toNumberOrNull(income._sum.baseAmountMinor) ?? 0,
        byCategory: [...byCategory.entries()]
          .map(([categoryId, v]) => ({ categoryId, ...v }))
          .filter((c) => c.totalMinor !== 0)
          .sort((a, b) => b.totalMinor - a.totalMinor),
        daily: days,
      };
    },
  };
}

export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
