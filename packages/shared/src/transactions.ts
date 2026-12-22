import { z } from 'zod';

import { CURRENCY_CODES } from './currencies';
import { isValidRate } from './fx';

/**
 * invest / divest: money into or out of something the user owns (gold, a certificate…). They are
 * made from "What I own", never typed in directly, and are neither spending nor income.
 */
export const TRANSACTION_TYPES = ['expense', 'income', 'transfer', 'refund', 'invest', 'divest'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/** Money amounts are always positive whole minor units. Direction comes from the type. */
export const positiveMinor = z
  .number()
  .int()
  .positive('Amount must be more than zero')
  .refine(Number.isSafeInteger, 'Amount is too large');

export const rateSchema = z.string().refine(isValidRate, 'Invalid exchange rate');

const base = {
  occurredAt: z.iso.datetime({ offset: true }),
  note: z.string().trim().max(200).optional(),
};

export const expenseInputSchema = z.object({
  type: z.literal('expense'),
  accountId: z.uuid(),
  amountMinor: positiveMinor,
  categoryId: z.string().min(1),
  merchant: z.string().trim().max(80).optional(),
  /** Required only when the account currency is not the user's base currency. */
  fxRateToBase: rateSchema.optional(),
  /**
   * Paid with money you had put aside: a goal (the car) or a sinking fund (Eid clothes).
   * It lowers that savings pot and does not lower "safe to spend" (the money was reserved already).
   */
  paidFrom: z.object({ kind: z.enum(['goal', 'fund']), id: z.uuid() }).optional(),
  ...base,
});

export const incomeInputSchema = expenseInputSchema.omit({ paidFrom: true }).extend({ type: z.literal('income') });

/** Moving your own money between your own accounts. Not spending, not income. */
export const transferInputSchema = z.object({
  type: z.literal('transfer'),
  accountId: z.uuid(),
  toAccountId: z.uuid(),
  amountMinor: positiveMinor,
  /** What arrived in the other account. Needed only when the two currencies differ. */
  toAmountMinor: positiveMinor.optional(),
  ...base,
});

/** Money back for an earlier expense. Category and currency follow the original expense. */
export const refundInputSchema = z.object({
  type: z.literal('refund'),
  accountId: z.uuid(),
  amountMinor: positiveMinor,
  refundOfId: z.uuid(),
  ...base,
});

export const transactionInputSchema = z.discriminatedUnion('type', [
  expenseInputSchema,
  incomeInputSchema,
  transferInputSchema,
  refundInputSchema,
]);
export type TransactionInput = z.infer<typeof transactionInputSchema>;

export const transactionQuerySchema = z.object({
  accountId: z.uuid().optional(),
  categoryId: z.string().optional(),
  type: z.enum(TRANSACTION_TYPES).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  /** A calendar month in Egypt, "2026-12". */
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  /** Search in merchant and note. */
  q: z.string().trim().min(1).max(60).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export type TransactionQuery = z.infer<typeof transactionQuerySchema>;

export type Transaction = {
  id: string;
  type: TransactionType;
  accountId: string;
  amountMinor: number;
  currency: string;
  /** Same amount in the user's base currency (EGP). Null for transfers. */
  baseAmountMinor: number | null;
  fxRateToBase: string | null;
  categoryId: string | null;
  merchant: string | null;
  note: string | null;
  occurredAt: string;
  toAccountId: string | null;
  toAmountMinor: number | null;
  toCurrency: string | null;
  refundOfId: string | null;
  /** Expenses paid from a savings goal or sinking fund. */
  paidFrom: { kind: 'goal' | 'fund'; id: string } | null;
  /** invest / divest: the holding bought or sold. */
  holdingId: string | null;
  createdAt: string;
};

export type TransactionPage = { items: Transaction[]; nextCursor: string | null };

/** A merchant you used before, with the category you used last time ("Seoudi" → food). */
export type MerchantSuggestion = { merchant: string; categoryId: string | null };

export const fxRateInputSchema = z.object({
  base: z.enum(CURRENCY_CODES as [string, ...string[]]),
  quote: z.enum(CURRENCY_CODES as [string, ...string[]]),
  rate: rateSchema,
  date: z.iso.date(),
});
export type FxRateInput = z.infer<typeof fxRateInputSchema>;
