import {
  type ContributionInput,
  type DatedAmount,
  dateInZone,
  goalProgress,
  inflationView,
  type SavingsEntry,
  type SavingsOverview,
  type StsSinkingFund,
  sinkingFundStatus,
} from '@masrofy/shared';

import { AppError } from '../lib/errors';
import { toNumber, toNumberOrNull } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE, type Clock } from '../lib/time';
import type { PlanService } from './plan-service';

export type PotKind = 'goal' | 'fund';

const potWhere = (kind: PotKind, id: string) => (kind === 'goal' ? { goalId: id } : { sinkingFundId: id });

/**
 * Goals and sinking funds ("pots"). A pot's money = what you put aside − what you took out
 * − expenses you paid from it. The money itself stays in your accounts: a pot is a label on it.
 */
export function createSavingsService(deps: { prisma: PrismaClient; plan: PlanService; clock: Clock }) {
  const { prisma, plan, clock } = deps;
  const today = () => dateInZone(clock(), APP_TIME_ZONE);

  async function ownedPot(userId: string, kind: PotKind, id: string) {
    const pot =
      kind === 'goal'
        ? await prisma.goal.findFirst({ where: { id, userId } })
        : await prisma.sinkingFund.findFirst({ where: { id, userId } });
    if (!pot) throw new AppError(404, kind === 'goal' ? 'GOAL_NOT_FOUND' : 'SINKING_FUND_NOT_FOUND', 'Not found');
    return pot;
  }

  /** Every pot's history at once, keyed "goal:<id>" / "fund:<id>". */
  async function allEntries(userId: string): Promise<Map<string, DatedAmount[]>> {
    const [contributions, expenses] = await Promise.all([
      prisma.savingsContribution.findMany({
        where: { userId },
        select: { goalId: true, sinkingFundId: true, amountMinor: true, occurredAt: true },
      }),
      prisma.transaction.findMany({
        where: {
          userId,
          type: { in: ['expense', 'refund'] },
          OR: [{ goalId: { not: null } }, { sinkingFundId: { not: null } }],
        },
        select: { type: true, goalId: true, sinkingFundId: true, baseAmountMinor: true, occurredAt: true },
      }),
    ]);
    const map = new Map<string, DatedAmount[]>();
    const add = (key: string, amountMinor: number, at: Date) => {
      const list = map.get(key) ?? [];
      list.push({ amountMinor, date: dateInZone(at, APP_TIME_ZONE) });
      map.set(key, list);
    };
    for (const c of contributions) {
      add(c.goalId ? `goal:${c.goalId}` : `fund:${c.sinkingFundId}`, toNumber(c.amountMinor), c.occurredAt);
    }
    for (const e of expenses) {
      const amount = toNumberOrNull(e.baseAmountMinor) ?? 0;
      add(e.goalId ? `goal:${e.goalId}` : `fund:${e.sinkingFundId}`, e.type === 'refund' ? amount : -amount, e.occurredAt);
    }
    return map;
  }

  const total = (list: DatedAmount[] = []) => list.reduce((s, e) => s + e.amountMinor, 0);

  async function overview(userId: string): Promise<SavingsOverview> {
    const now = today();
    const [user, p, entries] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      plan.all(userId),
      allEntries(userId),
    ]);
    const rate = user.inflationRateBps;
    const goals = p.goals.map((goal) => {
      const list = entries.get(`goal:${goal.id}`) ?? [];
      return {
        goal,
        progress: goalProgress(goal, total(list), now),
        inflation: rate ? inflationView(goal, list, rate, now) : null,
      };
    });
    const funds = p.sinkingFunds.map((fund) => ({
      fund,
      status: sinkingFundStatus(fund, entries.get(`fund:${fund.id}`) ?? [], now),
    }));
    return {
      today: now,
      baseCurrency: user.baseCurrency,
      inflationRateBps: rate,
      goals,
      funds,
      totalSavedMinor:
        goals.reduce((s, g) => s + Math.max(0, g.progress.savedMinor), 0) +
        funds.reduce((s, f) => s + Math.max(0, total(entries.get(`fund:${f.fund.id}`))), 0),
      monthlyMinor:
        p.goals.filter((g) => g.isActive).reduce((s, g) => s + (g.autoSaveMinor ?? 0), 0) +
        funds.reduce((s, f) => s + f.status.reserveMinor, 0),
    };
  }

  return {
    overview,

    /** What each active sinking fund needs this month (reserved before "safe to spend"). */
    async fundReserves(userId: string, on: string): Promise<StsSinkingFund[]> {
      const [funds, entries] = await Promise.all([plan.sinkingFunds.list(userId), allEntries(userId)]);
      return funds.map((f) => ({ reserveMinor: sinkingFundStatus(f, entries.get(`fund:${f.id}`) ?? [], on).reserveMinor }));
    },

    /** One pot's history, newest first. */
    async entries(userId: string, kind: PotKind, id: string): Promise<SavingsEntry[]> {
      await ownedPot(userId, kind, id);
      const [contributions, expenses] = await Promise.all([
        prisma.savingsContribution.findMany({ where: { userId, ...potWhere(kind, id) } }),
        prisma.transaction.findMany({ where: { userId, type: { in: ['expense', 'refund'] }, ...potWhere(kind, id) } }),
      ]);
      return [
        ...contributions.map((c) => ({
          id: c.id,
          kind: 'contribution' as const,
          amountMinor: toNumber(c.amountMinor),
          note: c.note,
          occurredAt: c.occurredAt.toISOString(),
        })),
        ...expenses.map((e) => ({
          id: e.id,
          kind: e.type === 'refund' ? ('refund' as const) : ('expense' as const),
          amountMinor: (e.type === 'refund' ? 1 : -1) * (toNumberOrNull(e.baseAmountMinor) ?? 0),
          note: e.merchant ?? e.note,
          occurredAt: e.occurredAt.toISOString(),
        })),
      ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    },

    /** Put money aside (positive) or take it out (negative). You can't take out more than is there. */
    async contribute(userId: string, kind: PotKind, id: string, input: ContributionInput) {
      await ownedPot(userId, kind, id);
      if (input.amountMinor < 0) {
        const entries = await allEntries(userId);
        if (total(entries.get(`${kind}:${id}`)) + input.amountMinor < 0) {
          throw new AppError(400, 'NOT_ENOUGH_SAVED', 'You can’t take out more than you saved');
        }
      }
      const row = await prisma.savingsContribution.create({
        data: {
          userId,
          ...potWhere(kind, id),
          amountMinor: BigInt(input.amountMinor),
          note: input.note || null,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : clock(),
        },
      });
      return { id: row.id, amountMinor: toNumber(row.amountMinor), occurredAt: row.occurredAt.toISOString() };
    },

    async removeContribution(userId: string, id: string) {
      const row = await prisma.savingsContribution.findFirst({ where: { id, userId } });
      if (!row) throw new AppError(404, 'CONTRIBUTION_NOT_FOUND', 'Not found');
      await prisma.savingsContribution.delete({ where: { id } });
    },
  };
}

export type SavingsService = ReturnType<typeof createSavingsService>;
