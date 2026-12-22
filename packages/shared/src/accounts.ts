import { z } from 'zod';

import { CURRENCY_CODES } from './currencies';

export const ACCOUNT_TYPES = ['bank', 'cash', 'wallet', 'card', 'crypto_exchange', 'broker'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

const currencySchema = z.enum(CURRENCY_CODES as [string, ...string[]]);

/** Whole minor units. Can be negative only for an opening balance (e.g. a credit card debt). */
const signedMinor = z.number().int().refine(Number.isSafeInteger, 'Amount is too large');

export const createAccountSchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: z.enum(ACCOUNT_TYPES),
  provider: z.string().trim().max(60).optional(),
  currency: currencySchema,
  openingBalanceMinor: signedMinor.default(0),
});
export type CreateAccountInput = z.infer<typeof createAccountSchema>;

/** Currency can't change after creation: old transactions would stop making sense. */
export const updateAccountSchema = createAccountSchema
  .omit({ currency: true })
  .partial()
  .extend({ isArchived: z.boolean().optional() });
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;

export type Account = {
  id: string;
  name: string;
  type: AccountType;
  provider: string | null;
  currency: string;
  openingBalanceMinor: number;
  /** opening balance + everything that came in − everything that went out */
  balanceMinor: number;
  isArchived: boolean;
  createdAt: string;
};

export type NetWorth = {
  baseCurrency: string;
  /** Accounts + holdings, in the base currency. Card debts count as negative. */
  totalMinor: number;
  /** Sum of all active accounts converted to the base currency. */
  accountsTotalMinor: number;
  /** What the user bought (gold, dollars, crypto, certificates) at the latest prices; 0 when none. */
  holdingsMinor: number;
  accounts: { id: string; currency: string; balanceMinor: number; baseMinor: number | null }[];
  /** Currencies with no known exchange rate: those accounts are left out of the total. */
  missingRates: string[];
};
