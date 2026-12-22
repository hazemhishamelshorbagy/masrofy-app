import {
  type ChancesInput,
  type ChancesOverview,
  chancesFromMonth,
  type CurrencyCode,
  dateInZone,
  monthKey,
  personalChances,
  rankMarketChances,
  shiftMonth,
  snoozeUntil,
} from '@masrofy/shared';

import { toDateOnly } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE, type Clock } from '../lib/time';
import type { AnalyticsService } from './analytics-service';
import type { BudgetService } from './budget-service';
import type { DashboardService } from './dashboard-service';
import type { InvestService } from './invest-service';
import type { PlanService } from './plan-service';
import type { SavingsService } from './savings-service';
import type { ZakatService } from './zakat-service';

const pad = (n: number) => String(n).padStart(2, '0');
function monthsFrom(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split('-').map(Number) as [number, number];
  for (let key = from; key <= to; ) {
    out.push(key);
    ({ y, m } = shiftMonth(y, m, 1));
    key = `${y}-${pad(m)}`;
  }
  return out;
}

/** Personal chances: tips from the user's own money, computed fresh on each request. */
export function createChancesService(deps: {
  prisma: PrismaClient;
  analytics: AnalyticsService;
  budgets: BudgetService;
  dashboard: DashboardService;
  plan: PlanService;
  savings: SavingsService;
  zakat: ZakatService;
  invest: InvestService;
  clock: Clock;
}) {
  const { prisma, analytics, budgets, dashboard, plan, savings, zakat, invest, clock } = deps;
  const today = () => dateInZone(clock(), APP_TIME_ZONE);

  async function input(userId: string, now: string, base: CurrencyCode, faith: boolean, rate: number | null): Promise<ChancesInput> {
    const thisMonth = monthKey(now);
    const months = monthsFrom(chancesFromMonth(now), thisMonth);
    const [p, liquid, saved, perMonth, lastBudget, z] = await Promise.all([
      plan.all(userId),
      dashboard.spendableBalance(userId, base),
      savings.overview(userId),
      Promise.all(months.map(async (month) => ({ month, spending: await analytics.monthSpending(userId, month) }))),
      budgets.forMonth(userId, months[months.length - 2]!),
      faith ? zakat.overview(userId) : Promise.resolve(null),
    ]);
    return {
      today: now,
      spending: perMonth.flatMap(({ month, spending }) =>
        [...spending.byCategory.entries()].map(([categoryId, amountMinor]) => ({ month, categoryId, amountMinor })),
      ),
      liquidMinor: liquid,
      savedMinor: saved.totalSavedMinor,
      inflationRateBps: rate,
      goals: p.goals.map((g) => ({ id: g.id, type: g.type, name: g.name, isActive: g.isActive })),
      debts: p.debts.map((d) => ({
        id: d.id,
        name: d.name,
        instalmentMinor: d.instalmentMinor,
        remainingMinor: d.remainingMinor,
        interestRateBps: d.interestRateBps ?? null,
      })),
      gameyas: p.gameyas,
      bills: p.bills.map((b) => ({ ...b, templateId: b.templateId ?? null })),
      lastMonthBudget: lastBudget.total ? { limitMinor: lastBudget.total.limitMinor, spentMinor: lastBudget.total.spentMinor } : null,
      zakat:
        z && z.estimate.leftMinor > 0
          ? {
              leftMinor: z.estimate.leftMinor,
              dueDate: z.estimate.hawl?.dueDate ?? null,
              monthlySetAsideMinor: z.estimate.monthlySetAsideMinor,
            }
          : null,
    };
  }

  return {
    async overview(userId: string): Promise<ChancesOverview> {
      const now = today();
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      const base = user.baseCurrency as CurrencyCode;
      const [all, hidden, opps, safe, { profile }] = await Promise.all([
        input(userId, now, base, user.faithLayerEnabled, user.inflationRateBps).then(personalChances),
        prisma.chanceDismissal.findMany({ where: { userId, until: { gt: toDateOnly(now) } }, select: { chanceId: true } }),
        invest.marketOpportunities(),
        invest.safeToInvest(userId),
        invest.profile(userId),
      ]);
      const hiddenIds = new Set(hidden.map((h) => h.chanceId));
      const chances = all.filter((c) => !hiddenIds.has(c.id));
      // Market chances: only with a full emergency fund, sized from what is safe to invest.
      const ranked = rankMarketChances(opps, profile, safe.safeMinor, now);
      const market = safe.lock ? [] : ranked.filter((c) => !hiddenIds.has(c.chanceId));
      const hiddenMarket = safe.lock ? 0 : ranked.length - market.length;
      return {
        today: now,
        baseCurrency: base,
        chances,
        hiddenCount: all.length - chances.length + hiddenMarket,
        market,
        marketLock: opps.length > 0 ? safe.lock : null,
        safeToInvestMinor: safe.safeMinor,
      };
    },

    /** "Not now": hide this chance for 30 days. */
    async dismiss(userId: string, chanceId: string) {
      const until = toDateOnly(snoozeUntil(today()));
      await prisma.chanceDismissal.upsert({
        where: { userId_chanceId: { userId, chanceId } },
        create: { userId, chanceId, until },
        update: { until },
      });
    },

    /** Show every hidden chance again. */
    async restoreAll(userId: string) {
      await prisma.chanceDismissal.deleteMany({ where: { userId } });
    },
  };
}

export type ChancesService = ReturnType<typeof createChancesService>;
