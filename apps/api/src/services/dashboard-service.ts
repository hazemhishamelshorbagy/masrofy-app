import {
  addDays,
  calculateSafeToSpend,
  convertMinor,
  type CurrencyCode,
  type Dashboard,
  dateInZone,
  type StsEvent,
} from '@masrofy/shared';

import { toNumberOrNull } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import type { AccountService } from './account-service';
import type { FxService } from './fx-service';
import type { PlanService } from './plan-service';

/** Masrofy is Egypt-only: "today" is today in Cairo. */
export const APP_TIME_ZONE = 'Africa/Cairo';
/** Enough history for the irregular-income baseline (3 full months) and the runway average. */
const HISTORY_DAYS = 130;
/** Money you can spend from. Cards (debt), Binance and brokers are not counted. */
const SPENDABLE = new Set(['bank', 'cash', 'wallet']);

export type Clock = () => Date;

export function createDashboardService(deps: {
  prisma: PrismaClient;
  accounts: AccountService;
  fx: FxService;
  plan: PlanService;
  clock: Clock;
}) {
  const { prisma, accounts, fx, plan, clock } = deps;

  /** Bank + cash + wallet balances in the base currency (accounts with no rate are skipped). */
  async function spendableBalance(userId: string, base: CurrencyCode): Promise<number> {
    let total = 0;
    for (const account of await accounts.list(userId)) {
      if (!SPENDABLE.has(account.type)) continue;
      const rate = await fx.latestRate(userId, account.currency, base);
      if (rate) total += convertMinor(account.balanceMinor, account.currency as CurrencyCode, base, rate);
    }
    return total;
  }

  return {
    spendableBalance,

    async get(userId: string): Promise<Dashboard> {
      const now = clock();
      const today = dateInZone(now, APP_TIME_ZONE);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      const base = user.baseCurrency as CurrencyCode;

      const [p, spendable, txs] = await Promise.all([
        plan.all(userId),
        spendableBalance(userId, base),
        prisma.transaction.findMany({
          where: {
            userId,
            type: { in: ['expense', 'refund', 'income'] },
            occurredAt: { gte: new Date(`${addDays(today, -HISTORY_DAYS)}T00:00:00Z`) },
          },
          select: { type: true, baseAmountMinor: true, occurredAt: true, category: { select: { kind: true } } },
        }),
      ]);

      // Everyday spending only: bills and installments were already reserved in the plan.
      const events: StsEvent[] = [];
      for (const t of txs) {
        const amount = toNumberOrNull(t.baseAmountMinor);
        if (amount === null) continue;
        const date = dateInZone(t.occurredAt, APP_TIME_ZONE);
        const at = t.occurredAt.getTime();
        if (t.type === 'income') events.push({ date, at, kind: 'income', amountMinor: amount });
        else if (t.category?.kind === 'expense') {
          events.push({ date, at, kind: 'spend', amountMinor: t.type === 'refund' ? -amount : amount });
        }
      }

      const incomes = await Promise.all(
        p.incomes.map(async (i) => {
          const rate = await fx.latestRate(userId, i.currency, base);
          return {
            name: i.name,
            currency: i.currency,
            amountBaseMinor: rate ? convertMinor(i.amountMinor, i.currency as CurrencyCode, base, rate) : null,
            payDay: i.payDay,
            isVariable: i.isVariable,
            paidEarlyOnWeekend: i.paidEarlyOnWeekend,
          };
        }),
      );

      const safeToSpend = calculateSafeToSpend({
        today,
        onboardedAt: user.onboardedAt
          ? { date: dateInZone(user.onboardedAt, APP_TIME_ZONE), at: user.onboardedAt.getTime() }
          : null,
        startingBalanceMinor: toNumberOrNull(user.startingBalanceMinor),
        spendableBalanceMinor: spendable,
        floorMinor: toNumberOrNull(user.safeToSpendFloorMinor),
        incomes,
        bills: p.bills,
        debts: p.debts,
        gameyas: p.gameyas,
        goals: p.goals,
        events,
      });

      const planEmpty =
        p.incomes.length + p.bills.length + p.debts.length + p.gameyas.length + p.goals.length === 0;
      return { baseCurrency: base, today, safeToSpend, spendableBalanceMinor: spendable, planEmpty };
    },

    /**
     * Finish onboarding. If the user has no accounts yet, the cash amount they typed becomes a
     * "Cash" account. The first cycle starts from the money they have right now.
     */
    async completeOnboarding(userId: string, cashBalanceMinor?: number) {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.onboardedAt) return user;
      const hasAccounts = (await prisma.account.count({ where: { userId } })) > 0;
      if (!hasAccounts && cashBalanceMinor !== undefined) {
        await accounts.create(userId, {
          name: 'Cash',
          type: 'cash',
          currency: user.baseCurrency,
          openingBalanceMinor: cashBalanceMinor,
        });
      }
      const starting = await spendableBalance(userId, user.baseCurrency as CurrencyCode);
      return prisma.user.update({
        where: { id: userId },
        data: { onboardedAt: clock(), startingBalanceMinor: BigInt(starting) },
      });
    },
  };
}

export type DashboardService = ReturnType<typeof createDashboardService>;
