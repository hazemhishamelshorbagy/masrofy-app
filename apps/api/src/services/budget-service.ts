import {
  type Budget,
  type BudgetAlert,
  budgetCrossing,
  type BudgetInput,
  budgetLine,
  dateInZone,
} from '@masrofy/shared';

import type { Prisma } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import { toNumber, toNumberOrNull } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE } from '../lib/time';
import type { AnalyticsService } from './analytics-service';

type BudgetRow = Prisma.BudgetGetPayload<{ include: { categoryLimits: true } }>;

export function createBudgetService(prisma: PrismaClient, analytics: AnalyticsService) {
  /** This month's budget, or else the latest earlier one (budgets carry over month to month). */
  async function effective(userId: string, month: string): Promise<{ row: BudgetRow | null; inherited: boolean }> {
    const row = await prisma.budget.findFirst({
      where: { userId, month: { lte: month } },
      orderBy: { month: 'desc' },
      include: { categoryLimits: true },
    });
    return { row, inherited: row !== null && row.month !== month };
  }

  async function forMonth(userId: string, month: string): Promise<Budget> {
    const [{ row, inherited }, spending] = await Promise.all([
      effective(userId, month),
      analytics.monthSpending(userId, month),
    ]);
    const totalLimit = row ? toNumberOrNull(row.totalLimitMinor) : null;
    return {
      month,
      inherited,
      isEmpty: row === null,
      notify80: row?.notify80 ?? true,
      notifyExceed: row?.notifyExceed ?? true,
      totalSpentMinor: spending.totalMinor,
      total: totalLimit === null ? null : budgetLine(spending.totalMinor, totalLimit),
      categories: (row?.categoryLimits ?? [])
        .map((l) => ({
          categoryId: l.categoryId,
          ...budgetLine(spending.byCategory.get(l.categoryId) ?? 0, toNumber(l.limitMinor)),
        }))
        .sort((a, b) => b.percent - a.percent),
    };
  }

  return {
    forMonth,
    current: (userId: string) => forMonth(userId, analytics.thisMonth()),

    /** Save the budget for this month (later months reuse it until changed). */
    async saveCurrent(userId: string, input: BudgetInput): Promise<Budget> {
      const month = analytics.thisMonth();
      const ids = input.categoryLimits.map((l) => l.categoryId);
      const valid = await prisma.category.count({
        where: { id: { in: ids }, OR: [{ userId: null }, { userId }], kind: { in: ['expense', 'bill'] } },
      });
      if (valid !== ids.length) throw new AppError(400, 'INVALID_CATEGORY', 'Budgets are for spending categories');

      const data = {
        totalLimitMinor: input.totalLimitMinor === null ? null : BigInt(input.totalLimitMinor),
        notify80: input.notify80,
        notifyExceed: input.notifyExceed,
      };
      await prisma.$transaction(async (tx) => {
        const budget = await tx.budget.upsert({
          where: { userId_month: { userId, month } },
          create: { userId, month, ...data },
          update: data,
        });
        await tx.budgetCategoryLimit.deleteMany({ where: { budgetId: budget.id } });
        await tx.budgetCategoryLimit.createMany({
          data: input.categoryLimits.map((l) => ({
            budgetId: budget.id,
            categoryId: l.categoryId,
            limitMinor: BigInt(l.limitMinor),
          })),
        });
      });
      return forMonth(userId, month);
    },

    /**
     * After a new expense: which limits did it just cross? (80% → warning, past 100% → over.)
     * Looks at the month the expense belongs to and that month's budget.
     */
    async alertsAfterExpense(
      userId: string,
      expense: { occurredAt: string; categoryId: string | null; baseAmountMinor: number | null },
    ): Promise<BudgetAlert[]> {
      if (expense.baseAmountMinor === null) return [];
      const month = dateInZone(new Date(expense.occurredAt), APP_TIME_ZONE).slice(0, 7);
      const { row } = await effective(userId, month);
      if (!row || (!row.notify80 && !row.notifyExceed)) return [];
      const spending = await analytics.monthSpending(userId, month);
      const settings = { notify80: row.notify80, notifyExceed: row.notifyExceed };
      const alerts: BudgetAlert[] = [];

      const check = (categoryId: string | null, after: number, limit: number) => {
        const level = budgetCrossing(after - expense.baseAmountMinor!, after, limit, settings);
        if (level) alerts.push({ categoryId, level, percent: budgetLine(after, limit).percent, limitMinor: limit });
      };
      const limit = row.categoryLimits.find((l) => l.categoryId === expense.categoryId);
      if (limit && expense.categoryId) {
        check(expense.categoryId, spending.byCategory.get(expense.categoryId) ?? 0, toNumber(limit.limitMinor));
      }
      if (row.totalLimitMinor !== null) check(null, spending.totalMinor, toNumber(row.totalLimitMinor));
      return alerts;
    },
  };
}

export type BudgetService = ReturnType<typeof createBudgetService>;
