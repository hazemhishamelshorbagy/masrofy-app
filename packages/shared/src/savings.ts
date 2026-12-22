import { z } from 'zod';

import { clampedDate, diffMonths, monthKey, parseDate } from './dates';
import type { InflationView } from './inflation';
import type { Goal } from './plan';

const positiveMinor = z.number().int().positive().refine(Number.isSafeInteger, 'Amount is too large');

// ─── Sinking funds: big costs that come once a year ───────────────────────────

export const SINKING_PRESETS = [
  'ramadan',
  'eid',
  'summer',
  'back_to_school',
  'car_license',
  'insurance',
  'gifts',
  'other',
] as const;
export type SinkingPreset = (typeof SINKING_PRESETS)[number];

export const sinkingFundInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  preset: z.enum(SINKING_PRESETS).default('other'),
  /** How much you will need. */
  amountMinor: positiveMinor,
  /** When you need it (next time). */
  dueDate: z.iso.date(),
  /** Comes back every year (Ramadan, Eid, school). */
  repeatsYearly: z.boolean().default(true),
  isActive: z.boolean().default(true),
});
export type SinkingFundInput = z.infer<typeof sinkingFundInputSchema>;
export type SinkingFund = SinkingFundInput & { id: string };

// ─── Money in and out of a goal or a fund ─────────────────────────────────────

/** Positive = put money aside, negative = take it out. The money stays in your accounts: this is a label. */
export const contributionInputSchema = z.object({
  amountMinor: z
    .number()
    .int()
    .refine((n) => n !== 0, 'Amount can’t be zero')
    .refine(Number.isSafeInteger, 'Amount is too large'),
  note: z.string().trim().max(120).optional(),
  occurredAt: z.iso.datetime({ offset: true }).optional(),
});
export type ContributionInput = z.infer<typeof contributionInputSchema>;

/** One line in a pot's history: money put aside, taken out, or an expense paid from it. */
export type SavingsEntry = {
  id: string;
  kind: 'contribution' | 'expense' | 'refund';
  /** Signed: expenses and withdrawals are negative. */
  amountMinor: number;
  note: string | null;
  occurredAt: string;
};

/** For the progress math: a signed amount on a calendar date. */
export type DatedAmount = { amountMinor: number; date: string };

// ─── Progress ─────────────────────────────────────────────────────────────────

export type GoalProgress = {
  savedMinor: number;
  remainingMinor: number;
  /** Whole percent, 0–100. */
  percent: number;
  reached: boolean;
  /** Months until the target date (0 = the date has passed). Null without a date. */
  monthsLeft: number | null;
  /** To reach the target on time. Null without a date. */
  monthlyNeededMinor: number | null;
  /** At the auto-save amount you reach it in this month ("2028-03"). Null without auto-save. */
  projectedMonth: string | null;
  /** Auto-save is enough to reach the target by its date. Null when one of the two is missing. */
  onTrack: boolean | null;
};

function monthPlus(today: string, n: number): string {
  const { y, m } = parseDate(today);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function goalProgress(
  goal: { targetMinor: number; targetDate: string | null; autoSaveMinor: number | null },
  savedMinor: number,
  today: string,
): GoalProgress {
  const remainingMinor = Math.max(0, goal.targetMinor - savedMinor);
  const reached = remainingMinor === 0;
  const percent = Math.min(100, Math.max(0, Math.floor((savedMinor * 100) / goal.targetMinor)));

  let monthsLeft: number | null = null;
  let monthlyNeededMinor: number | null = null;
  if (goal.targetDate) {
    monthsLeft = goal.targetDate <= today ? 0 : Math.max(1, diffMonths(monthKey(goal.targetDate), monthKey(today)));
    monthlyNeededMinor = reached ? 0 : Math.ceil(remainingMinor / Math.max(1, monthsLeft));
  }
  const projectedMonth =
    !reached && goal.autoSaveMinor ? monthPlus(today, Math.ceil(remainingMinor / goal.autoSaveMinor)) : null;
  let onTrack: boolean | null = null;
  if (reached) onTrack = true;
  else if (monthsLeft === 0) onTrack = false;
  else if (goal.autoSaveMinor && monthlyNeededMinor !== null) onTrack = goal.autoSaveMinor >= monthlyNeededMinor;

  return { savedMinor, remainingMinor, percent, reached, monthsLeft, monthlyNeededMinor, projectedMonth, onTrack };
}

export type SinkingFundStatus = {
  /** The next time you need the money (rolls to next year for yearly funds). */
  dueDate: string;
  /** Saved since the last time it was due. */
  savedMinor: number;
  remainingMinor: number;
  percent: number;
  /** Months to save in, counting this one (≥ 1). */
  monthsLeft: number;
  /** Put aside this month. Also reserved before "safe to spend". */
  reserveMinor: number;
  /** A one-time fund whose date has passed. */
  passed: boolean;
};

/** Same day, `years` later (29 Feb → 28 Feb). */
function plusYears(date: string, years: number): string {
  const { y, m, d } = parseDate(date);
  return clampedDate(y + years, m, d);
}

/**
 * Where a sinking fund stands today. Example: Eid clothes 3,000 on 2027-03-20, 1,000 saved,
 * today 2027-01-10 → 2 months left → put aside 1,000 a month.
 * Yearly funds roll over: after the date, a new round starts and only money saved since counts.
 */
export function sinkingFundStatus(
  fund: { amountMinor: number; dueDate: string; repeatsYearly: boolean; isActive: boolean },
  entries: DatedAmount[],
  today: string,
): SinkingFundStatus {
  let dueDate = fund.dueDate;
  let previous: string | null = null;
  if (fund.repeatsYearly) {
    let k = 0;
    while (plusYears(fund.dueDate, k) < today) k++;
    dueDate = plusYears(fund.dueDate, k);
    previous = k > 0 ? plusYears(fund.dueDate, k - 1) : null;
  }
  const passed = dueDate < today;
  const savedMinor = entries
    .filter((e) => previous === null || e.date > previous)
    .reduce((sum, e) => sum + e.amountMinor, 0);
  const remainingMinor = Math.max(0, fund.amountMinor - savedMinor);
  const monthsLeft = passed ? 1 : Math.max(1, diffMonths(monthKey(dueDate), monthKey(today)));
  const reserveMinor = fund.isActive && !passed ? Math.ceil(remainingMinor / monthsLeft) : 0;
  const percent = Math.min(100, Math.max(0, Math.floor((savedMinor * 100) / fund.amountMinor)));
  return { dueDate, savedMinor, remainingMinor, percent, monthsLeft, reserveMinor, passed };
}

// ─── What GET /savings returns ────────────────────────────────────────────────

export type GoalWithProgress = {
  goal: Goal;
  progress: GoalProgress;
  /** Only when the user set an inflation rate. */
  inflation: InflationView | null;
};
export type FundWithStatus = { fund: SinkingFund; status: SinkingFundStatus };

export type SavingsOverview = {
  today: string;
  baseCurrency: string;
  inflationRateBps: number | null;
  goals: GoalWithProgress[];
  funds: FundWithStatus[];
  /** Everything put aside in goals and funds. */
  totalSavedMinor: number;
  /** Put aside each month: goal auto-saves + this month's fund reserves (active ones). */
  monthlyMinor: number;
};
