import { csvRow, type DeleteAccountInput, minorToPlain } from '@masrofy/shared';

import { AppError } from '../lib/errors';
import { verifyPassword } from '../lib/password';
import type { PrismaClient } from '../lib/prisma';
import type { Clock } from '../lib/time';

/** Plain JSON values: whole numbers stay numbers (amounts in minor units), decimals become numbers too. */
function plain(value: unknown): unknown {
  if (typeof value === 'bigint') return Number(value);
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    // Prisma decimals (prices, rates) have toNumber(); turn them into numbers before JSON makes them text.
    if (typeof (value as { toNumber?: unknown }).toNumber === 'function') return (value as { toNumber: () => number }).toNumber();
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  }
  return value;
}

const CSV_HEADER = ['date', 'type', 'amount', 'currency', 'amount_egp', 'account', 'to_account', 'to_amount', 'category', 'merchant', 'note'];

/**
 * "My data": everything the user put in the app, as one JSON file or the transactions as a CSV
 * spreadsheet, and deleting the account with all of it.
 */
export function createMyDataService(deps: { prisma: PrismaClient; clock: Clock }) {
  const { prisma, clock } = deps;

  return {
    /** Every row that belongs to the user. Leaves out password hashes, Google ids and sign-in tokens. */
    async exportJson(userId: string) {
      const where = { userId };
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          email: true,
          name: true,
          baseCurrency: true,
          faithLayerEnabled: true,
          onboardedAt: true,
          startingBalanceMinor: true,
          safeToSpendFloorMinor: true,
          inflationRateBps: true,
          createdAt: true,
        },
      });
      const [
        accounts,
        transactions,
        categories,
        fxRates,
        incomeSources,
        bills,
        debts,
        debtPayments,
        gameyas,
        goals,
        sinkingFunds,
        savingsContributions,
        budgets,
        zakatProfile,
        zakatAssets,
        zakatPayments,
        holdings,
        priceAlerts,
        investProfile,
        chanceDismissals,
      ] = await Promise.all([
        prisma.account.findMany({ where, orderBy: { createdAt: 'asc' } }),
        prisma.transaction.findMany({ where, orderBy: { occurredAt: 'asc' } }),
        prisma.category.findMany({ where, orderBy: { sortOrder: 'asc' } }),
        prisma.fxRate.findMany({ where }),
        prisma.incomeSource.findMany({ where }),
        prisma.bill.findMany({ where }),
        prisma.debt.findMany({ where }),
        prisma.debtPayment.findMany({ where }),
        prisma.gameya.findMany({ where }),
        prisma.goal.findMany({ where }),
        prisma.sinkingFund.findMany({ where }),
        prisma.savingsContribution.findMany({ where }),
        prisma.budget.findMany({ where, include: { categoryLimits: true } }),
        prisma.zakatProfile.findUnique({ where }),
        prisma.zakatAsset.findMany({ where }),
        prisma.zakatPayment.findMany({ where }),
        prisma.holding.findMany({ where, orderBy: { createdAt: 'asc' } }),
        prisma.priceAlert.findMany({ where }),
        prisma.investProfile.findUnique({ where }),
        prisma.chanceDismissal.findMany({ where }),
      ]);
      return plain({
        app: 'Masrofy',
        exportedAt: clock().toISOString(),
        note: 'Amounts ending in "Minor" are in the smallest unit (piasters for EGP: 12345 = EGP 123.45).',
        user,
        accounts,
        transactions,
        categories,
        fxRates,
        incomeSources,
        bills,
        debts,
        debtPayments,
        gameyas,
        goals,
        sinkingFunds,
        savingsContributions,
        budgets,
        zakatProfile,
        zakatAssets,
        zakatPayments,
        holdings,
        priceAlerts,
        investProfile,
        chanceDismissals,
      }) as Record<string, unknown>;
    },

    /** All transactions as a spreadsheet (oldest first), with names in place of ids. */
    async exportCsv(userId: string): Promise<string> {
      const [rows, currencies] = await Promise.all([
        prisma.transaction.findMany({
          where: { userId },
          orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
          include: { account: { select: { name: true } }, toAccount: { select: { name: true, currency: true } }, category: { select: { name: true } } },
        }),
        prisma.currency.findMany({ select: { code: true, minorDigits: true } }),
      ]);
      const digits = new Map(currencies.map((c) => [c.code, c.minorDigits]));
      const money = (minor: bigint | null, currency: string) => (minor === null ? null : minorToPlain(Number(minor), digits.get(currency) ?? 2));
      const lines = rows.map((t) =>
        csvRow([
          t.occurredAt.toISOString().slice(0, 10),
          t.type,
          money(t.amountMinor, t.currency),
          t.currency,
          money(t.baseAmountMinor, 'EGP'),
          t.account.name,
          t.toAccount?.name ?? null,
          t.toAccount ? money(t.toAmountMinor, t.toAccount.currency) : null,
          t.category?.name ?? null,
          t.merchant,
          t.note,
        ]),
      );
      // The byte-order mark makes Excel read Arabic text as UTF-8.
      return `\uFEFF${[CSV_HEADER.join(','), ...lines].join('\r\n')}\r\n`;
    },

    /** Delete the account and everything in it, for good. */
    async deleteAccount(userId: string, input: DeleteAccountInput): Promise<void> {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, passwordHash: true } });
      if (input.email !== user.email.toLowerCase()) {
        throw new AppError(400, 'EMAIL_MISMATCH', 'Type the email you signed up with');
      }
      if (user.passwordHash && !(input.password && (await verifyPassword(input.password, user.passwordHash)))) {
        throw new AppError(400, 'WRONG_PASSWORD', 'Wrong password');
      }
      await prisma.$transaction([
        // Refunds point at their expense, and transactions at their accounts, without cascading:
        // remove them in that order, then everything else goes with the user.
        prisma.transaction.deleteMany({ where: { userId, refundOfId: { not: null } } }),
        prisma.transaction.deleteMany({ where: { userId } }),
        prisma.user.delete({ where: { id: userId } }),
      ]);
    },
  };
}

export type MyDataService = ReturnType<typeof createMyDataService>;
