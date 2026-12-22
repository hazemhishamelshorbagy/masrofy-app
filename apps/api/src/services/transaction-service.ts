import {
  convertMinor,
  type MerchantSuggestion,
  monthRangeInZone,
  type CurrencyCode,
  type Transaction as TransactionDto,
  type TransactionInput,
  type TransactionPage,
  type TransactionQuery,
  type TransactionType,
} from '@masrofy/shared';

import type { Prisma, Transaction } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import { decimalToString, toDateOnly, toNumber, toNumberOrNull } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE } from '../lib/time';
import type { AccountService } from './account-service';

type Row = Transaction & { toAccount: { currency: string } | null };

const notFound = () => new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found');
const holdingMovement = () =>
  new AppError(409, 'HOLDING_MOVEMENT', 'This is a purchase or sale: change it from "What I own"');
const badRequest = (code: string, message: string) => new AppError(400, code, message);

function toDto(t: Row): TransactionDto {
  return {
    id: t.id,
    type: t.type as TransactionType,
    accountId: t.accountId,
    amountMinor: toNumber(t.amountMinor),
    currency: t.currency,
    baseAmountMinor: toNumberOrNull(t.baseAmountMinor),
    fxRateToBase: decimalToString(t.fxRateToBase),
    categoryId: t.categoryId,
    merchant: t.merchant,
    note: t.note,
    occurredAt: t.occurredAt.toISOString(),
    toAccountId: t.toAccountId,
    toAmountMinor: toNumberOrNull(t.toAmountMinor),
    toCurrency: t.toAccount?.currency ?? null,
    refundOfId: t.refundOfId,
    paidFrom: t.goalId
      ? { kind: 'goal', id: t.goalId }
      : t.sinkingFundId
        ? { kind: 'fund', id: t.sinkingFundId }
        : null,
    holdingId: t.holdingId,
    createdAt: t.createdAt.toISOString(),
  };
}

/** Cursor = "<occurredAt ISO>|<id>", base64url. Newest first, ties broken by id. */
function encodeCursor(t: Transaction): string {
  return Buffer.from(`${t.occurredAt.toISOString()}|${t.id}`).toString('base64url');
}
function decodeCursor(cursor: string): { at: Date; id: string } {
  const [at, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  const date = new Date(at ?? '');
  if (!id || Number.isNaN(date.getTime())) throw badRequest('INVALID_CURSOR', 'Invalid cursor');
  return { at: date, id };
}

export function createTransactionService(prisma: PrismaClient, accounts: AccountService) {
  async function getOwned(userId: string, id: string): Promise<Row> {
    const t = await prisma.transaction.findFirst({ where: { id, userId }, include: { toAccount: true } });
    if (!t) throw notFound();
    return t;
  }

  async function usableAccount(userId: string, id: string) {
    const account = await accounts.getOwned(userId, id);
    if (account.isArchived) throw new AppError(409, 'ACCOUNT_ARCHIVED', 'This account is archived');
    return account;
  }

  /** Validate the input and turn it into the exact row we will store. `editingId` = the row being edited. */
  async function prepare(
    userId: string,
    input: TransactionInput,
    editingId?: string,
  ): Promise<Prisma.TransactionUncheckedCreateInput> {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const base = user.baseCurrency as CurrencyCode;
    const account = await usableAccount(userId, input.accountId);
    const currency = account.currency as CurrencyCode;
    const common = {
      userId,
      accountId: account.id,
      type: input.type,
      amountMinor: BigInt(input.amountMinor),
      currency,
      occurredAt: new Date(input.occurredAt),
      note: input.note || null,
    };

    if (input.type === 'expense' || input.type === 'income') {
      const category = await prisma.category.findFirst({
        where: { id: input.categoryId, OR: [{ userId: null }, { userId }] },
      });
      const allowedKinds = input.type === 'income' ? ['income'] : ['expense', 'bill'];
      if (!category || !allowedKinds.includes(category.kind)) {
        throw badRequest('INVALID_CATEGORY', `Pick a valid ${input.type} category`);
      }

      let rate = '1';
      if (currency !== base) {
        if (!input.fxRateToBase) {
          throw badRequest('FX_RATE_REQUIRED', `Enter the ${currency} → ${base} exchange rate for this day`);
        }
        rate = input.fxRateToBase;
        // Remember the rate the user used, so net worth can use it too.
        await prisma.fxRate.create({
          data: { userId, base: currency, quote: base, rate, date: toDateOnly(input.occurredAt), source: 'manual' },
        });
      }
      // "Paid from savings": the goal or fund must be yours.
      const paidFrom = input.type === 'expense' ? input.paidFrom : undefined;
      if (paidFrom) {
        const pot =
          paidFrom.kind === 'goal'
            ? await prisma.goal.findFirst({ where: { id: paidFrom.id, userId } })
            : await prisma.sinkingFund.findFirst({ where: { id: paidFrom.id, userId } });
        if (!pot) throw badRequest('INVALID_SAVINGS_POT', 'Choose one of your goals or funds');
      }
      return {
        ...common,
        categoryId: category.id,
        merchant: input.merchant || null,
        fxRateToBase: rate,
        baseAmountMinor: BigInt(convertMinor(input.amountMinor, currency, base, rate)),
        goalId: paidFrom?.kind === 'goal' ? paidFrom.id : null,
        sinkingFundId: paidFrom?.kind === 'fund' ? paidFrom.id : null,
      };
    }

    if (input.type === 'transfer') {
      if (input.toAccountId === input.accountId) {
        throw badRequest('SAME_ACCOUNT', 'Choose two different accounts');
      }
      const to = await usableAccount(userId, input.toAccountId);
      let toAmount = input.toAmountMinor ?? input.amountMinor;
      if (to.currency === currency) {
        if (input.toAmountMinor !== undefined && input.toAmountMinor !== input.amountMinor) {
          throw badRequest('AMOUNT_MISMATCH', 'Same currency: the amount that arrives must equal the amount sent');
        }
        toAmount = input.amountMinor;
      } else if (input.toAmountMinor === undefined) {
        throw badRequest('TO_AMOUNT_REQUIRED', `Enter how much ${to.currency} arrived`);
      }
      return { ...common, toAccountId: to.id, toAmountMinor: BigInt(toAmount) };
    }

    // Refund: money back for an earlier expense, into an account of the same currency.
    const original = await prisma.transaction.findFirst({ where: { id: input.refundOfId, userId } });
    if (!original || original.type !== 'expense') {
      throw badRequest('INVALID_REFUND', 'A refund must point to one of your expenses');
    }
    if (original.currency !== currency) {
      throw badRequest('CURRENCY_MISMATCH', `Refund into an account in ${original.currency}`);
    }
    const already = await prisma.transaction.aggregate({
      where: { refundOfId: original.id, ...(editingId ? { id: { not: editingId } } : {}) },
      _sum: { amountMinor: true },
    });
    if ((already._sum.amountMinor ?? 0n) + BigInt(input.amountMinor) > original.amountMinor) {
      throw badRequest('REFUND_TOO_LARGE', 'Refunds can’t be more than the original expense');
    }
    const rate = decimalToString(original.fxRateToBase) ?? '1';
    return {
      ...common,
      refundOfId: original.id,
      categoryId: original.categoryId,
      // Money back for something paid from savings goes back to that goal or fund.
      goalId: original.goalId,
      sinkingFundId: original.sinkingFundId,
      merchant: original.merchant,
      fxRateToBase: rate,
      baseAmountMinor: BigInt(convertMinor(input.amountMinor, currency, base, rate)),
    };
  }

  return {
    async list(userId: string, q: TransactionQuery): Promise<TransactionPage> {
      const cursor = q.cursor ? decodeCursor(q.cursor) : null;
      const where: Prisma.TransactionWhereInput = {
        userId,
        ...(q.type && { type: q.type }),
        ...(q.categoryId && { categoryId: q.categoryId }),
        AND: [
          q.accountId ? { OR: [{ accountId: q.accountId }, { toAccountId: q.accountId }] } : {},
          q.from || q.to
            ? { occurredAt: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lt: new Date(q.to) }) } }
            : {},
          q.month
            ? (({ start, end }) => ({ occurredAt: { gte: start, lt: end } }))(monthRangeInZone(q.month, APP_TIME_ZONE))
            : {},
          q.q
            ? {
                OR: [
                  { merchant: { contains: q.q, mode: 'insensitive' as const } },
                  { note: { contains: q.q, mode: 'insensitive' as const } },
                ],
              }
            : {},
          cursor
            ? { OR: [{ occurredAt: { lt: cursor.at } }, { occurredAt: cursor.at, id: { lt: cursor.id } }] }
            : {},
        ],
      };
      const rows = await prisma.transaction.findMany({
        where,
        include: { toAccount: true },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: q.limit + 1,
      });
      const page = rows.slice(0, q.limit);
      const last = page.at(-1);
      return { items: page.map(toDto), nextCursor: rows.length > q.limit && last ? encodeCursor(last) : null };
    },

    /** Places you paid before, newest first, with the category you used last time there. */
    async merchants(userId: string): Promise<MerchantSuggestion[]> {
      const rows = await prisma.transaction.findMany({
        where: { userId, type: 'expense', merchant: { not: null } },
        select: { merchant: true, categoryId: true },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: 500,
      });
      const seen = new Map<string, MerchantSuggestion>();
      for (const r of rows) {
        const key = r.merchant!.trim().toLowerCase();
        if (key && !seen.has(key)) seen.set(key, { merchant: r.merchant!.trim(), categoryId: r.categoryId });
        if (seen.size === 50) break;
      }
      return [...seen.values()];
    },

    async get(userId: string, id: string): Promise<TransactionDto> {
      return toDto(await getOwned(userId, id));
    },

    async create(userId: string, input: TransactionInput): Promise<TransactionDto> {
      const data = await prepare(userId, input);
      return toDto(await prisma.transaction.create({ data, include: { toAccount: true } }));
    },

    /** Replace a transaction with new values (same rules as creating one). */
    async replace(userId: string, id: string, input: TransactionInput): Promise<TransactionDto> {
      const existing = await getOwned(userId, id);
      if (existing.holdingId) throw holdingMovement();
      const refunds = await prisma.transaction.aggregate({ where: { refundOfId: id }, _sum: { amountMinor: true } });
      const refunded = refunds._sum.amountMinor ?? 0n;
      if (refunded > 0n) {
        if (input.type !== 'expense') {
          throw new AppError(409, 'HAS_REFUNDS', 'This expense has refunds, so it must stay an expense');
        }
        if (BigInt(input.amountMinor) < refunded || input.accountId !== existing.accountId) {
          throw new AppError(409, 'HAS_REFUNDS', 'This expense has refunds: keep the account and the amount ≥ refunds');
        }
      }
      const data = await prepare(userId, input, id);
      const cleared = {
        categoryId: null,
        merchant: null,
        fxRateToBase: null,
        baseAmountMinor: null,
        toAccountId: null,
        toAmountMinor: null,
        refundOfId: null,
        goalId: null,
        sinkingFundId: null,
      };
      const updated = await prisma.transaction.update({
        where: { id },
        data: { ...cleared, ...data, userId: undefined },
        include: { toAccount: true },
      });
      return toDto(updated);
    },

    async remove(userId: string, id: string): Promise<void> {
      if ((await getOwned(userId, id)).holdingId) throw holdingMovement();
      const refunds = await prisma.transaction.count({ where: { refundOfId: id } });
      if (refunds > 0) {
        throw new AppError(409, 'HAS_REFUNDS', 'Delete the refunds of this expense first');
      }
      if (await prisma.debtPayment.count({ where: { transactionId: id } })) {
        throw new AppError(409, 'DEBT_PAYMENT', 'This is a debt payment: undo it from the debt');
      }
      if (await prisma.zakatPayment.count({ where: { transactionId: id } })) {
        throw new AppError(409, 'ZAKAT_PAYMENT', 'This is a zakat payment: undo it from Zakat');
      }
      await prisma.transaction.delete({ where: { id } });
    },
  };
}

export type TransactionService = ReturnType<typeof createTransactionService>;
