import { z } from 'zod';

import type { SinkingFund } from './savings';

import { CURRENCY_CODES } from './currencies';

/**
 * The monthly plan: income, bills, installments, gam'eya and goals.
 * Everything except income is in the user's base currency (EGP).
 */

const positiveMinor = z.number().int().positive().refine(Number.isSafeInteger, 'Amount is too large');
const nonNegativeMinor = z.number().int().min(0).refine(Number.isSafeInteger, 'Amount is too large');
const name = z.string().trim().min(1).max(60);
const optionalText = z.string().trim().max(60).optional();
const dayOfMonth = z.number().int().min(1).max(31);
const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM');

// ─── Income ───────────────────────────────────────────────────────────────────

export const INCOME_TYPES = ['salary', 'freelance', 'rent', 'remittance', 'pension', 'other'] as const;
export type IncomeType = (typeof INCOME_TYPES)[number];

export const incomeSourceInputSchema = z.object({
  name,
  type: z.enum(INCOME_TYPES),
  /** Per month. For irregular income: a careful estimate (your lowest month). */
  amountMinor: positiveMinor,
  currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  /** Day of the month it arrives. Null = no fixed day (irregular). */
  payDay: dayOfMonth.nullable().default(null),
  /** Changes from month to month (freelance, commission). */
  isVariable: z.boolean().default(false),
  /** When pay day is a Friday or Saturday, the money arrives on the Thursday before. */
  paidEarlyOnWeekend: z.boolean().default(false),
});
export type IncomeSourceInput = z.infer<typeof incomeSourceInputSchema>;
export type IncomeSource = IncomeSourceInput & { id: string };

// ─── Bills ────────────────────────────────────────────────────────────────────

export const BILL_FREQUENCIES = ['monthly', 'bimonthly', 'quarterly', 'yearly'] as const;
export type BillFrequency = (typeof BILL_FREQUENCIES)[number];

/** How many months one payment covers. */
export const FREQUENCY_MONTHS: Record<BillFrequency, number> = { monthly: 1, bimonthly: 2, quarterly: 3, yearly: 12 };

export const billInputSchema = z.object({
  name,
  templateId: z.string().max(40).nullable().default(null),
  provider: optionalText,
  categoryId: z.string().min(1).max(40),
  /** One payment. A yearly bill of 12,000 is saved as 12,000; the plan reserves 1,000 a month. */
  amountMinor: positiveMinor,
  frequency: z.enum(BILL_FREQUENCIES),
  dueDay: dayOfMonth,
  /** For bills not paid every month: one month when it is due (1–12), e.g. school fees in September = 9. */
  dueMonth: z.number().int().min(1).max(12).nullable().default(null),
  /** Prepaid meter / card: the amount is the usual top-up. */
  isPrepaid: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type BillInput = z.infer<typeof billInputSchema>;
export type Bill = Omit<BillInput, 'provider'> & { id: string; provider: string | null };

// ─── Installments & debts ─────────────────────────────────────────────────────

export const DEBT_KINDS = ['installment', 'bnpl', 'loan', 'credit_card', 'personal'] as const;
export type DebtKind = (typeof DEBT_KINDS)[number];

export const debtInputSchema = z.object({
  name,
  lender: optionalText,
  kind: z.enum(DEBT_KINDS),
  /** Paid every month. */
  instalmentMinor: positiveMinor,
  /** Still owed in total. 0 = paid off. */
  remainingMinor: nonNegativeMinor,
  dueDay: dayOfMonth,
  /** Last payment date, if known. */
  endDate: z.iso.date().nullable().default(null),
  /** Yearly interest in basis points (22.5% = 2250). Null/0 = no interest (most BNPL and shop installments). */
  interestRateBps: z.number().int().min(0).max(10_000).nullable().default(null),
});
export type DebtInput = z.infer<typeof debtInputSchema>;

/** POST /debts/:id/payments. With an account, the payment is also recorded as an expense from it. */
export const debtPaymentInputSchema = z.object({
  amountMinor: positiveMinor,
  accountId: z.uuid().optional(),
  occurredAt: z.iso.datetime({ offset: true }).optional(),
});
export type DebtPaymentInput = z.infer<typeof debtPaymentInputSchema>;
export type DebtPayment = { id: string; debtId: string; amountMinor: number; occurredAt: string; transactionId: string | null };
export type Debt = Omit<DebtInput, 'lender'> & { id: string; lender: string | null };

// ─── Gam'eya (rotating savings circle) ────────────────────────────────────────

export const gameyaInputSchema = z
  .object({
    name,
    membersCount: z.number().int().min(2).max(60),
    monthlyMinor: positiveMinor,
    /** First month of the circle, "2026-01". */
    startMonth: monthKey,
    /** The month you receive the big payout. */
    myTurnMonth: monthKey,
  })
  .refine(
    (g) => {
      const months = (key: string) => {
        const [y, m] = key.split('-').map(Number) as [number, number];
        return y * 12 + m;
      };
      const offset = months(g.myTurnMonth) - months(g.startMonth);
      return offset >= 0 && offset < g.membersCount;
    },
    { path: ['myTurnMonth'], message: 'Your turn must be inside the circle' },
  );
export type GameyaInput = z.infer<typeof gameyaInputSchema>;
export type Gameya = GameyaInput & { id: string };

// ─── Goals ────────────────────────────────────────────────────────────────────

export const GOAL_TYPES = ['emergency', 'car', 'wedding', 'travel', 'hajj_umrah', 'home', 'education', 'other'] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export const goalInputSchema = z.object({
  type: z.enum(GOAL_TYPES),
  name,
  targetMinor: positiveMinor,
  targetDate: z.iso.date().nullable().default(null),
  /** Put aside every month before "safe to spend" is calculated. */
  autoSaveMinor: positiveMinor.nullable().default(null),
  isActive: z.boolean().default(true),
});
export type GoalInput = z.infer<typeof goalInputSchema>;
export type Goal = GoalInput & { id: string };

// ─── Onboarding & settings ────────────────────────────────────────────────────

export const completeOnboardingSchema = z.object({
  /** Only when the user has no accounts yet: we create a "Cash" account with this amount. */
  cashBalanceMinor: nonNegativeMinor.optional(),
});
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;

export const updateMeSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  /** If the daily amount drops below this, goal auto-saves pause this cycle. Null = no floor. */
  safeToSpendFloorMinor: positiveMinor.nullable().optional(),
  /** Yearly inflation the user wants us to use, in basis points (13.5% = 1350). Null = not set. */
  inflationRateBps: z.number().int().min(0).max(20_000).nullable().optional(),
  /** Turn the zakat & giving features on or off. */
  faithLayerEnabled: z.boolean().optional(),
});
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

export type Plan = {
  incomes: IncomeSource[];
  bills: Bill[];
  debts: Debt[];
  gameyas: Gameya[];
  goals: Goal[];
  sinkingFunds: SinkingFund[];
};
