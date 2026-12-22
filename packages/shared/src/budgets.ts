import { z } from 'zod';

const positiveMinor = z.number().int().positive().refine(Number.isSafeInteger, 'Amount is too large');

/** PUT /budgets/current — the budget for this month. */
export const budgetInputSchema = z
  .object({
    /** A limit for all spending this month. Null = no total limit. */
    totalLimitMinor: positiveMinor.nullable().default(null),
    /** Warn at 80% of a limit. */
    notify80: z.boolean().default(true),
    /** Warn when a limit is passed. */
    notifyExceed: z.boolean().default(true),
    categoryLimits: z
      .array(z.object({ categoryId: z.string().min(1).max(40), limitMinor: positiveMinor }))
      .max(40)
      .default([]),
  })
  .refine((b) => new Set(b.categoryLimits.map((l) => l.categoryId)).size === b.categoryLimits.length, {
    path: ['categoryLimits'],
    message: 'Each category can have one limit',
  });
export type BudgetInput = z.infer<typeof budgetInputSchema>;

export type BudgetStatus = 'ok' | 'warning' | 'over';

export type BudgetLine = {
  limitMinor: number;
  spentMinor: number;
  /** Whole percent of the limit used (can pass 100). */
  percent: number;
  status: BudgetStatus;
};

export type Budget = {
  /** "2026-12" */
  month: string;
  /** No budget saved for this month yet: these are last month's settings, carried over. */
  inherited: boolean;
  /** True when there is no budget at all yet. */
  isEmpty: boolean;
  notify80: boolean;
  notifyExceed: boolean;
  totalSpentMinor: number;
  total: BudgetLine | null;
  categories: (BudgetLine & { categoryId: string })[];
};

/** A limit just crossed by a new expense: shown to the user right after saving it. */
export type BudgetAlert = { categoryId: string | null; level: 'warning' | 'over'; percent: number; limitMinor: number };

export const WARNING_PERCENT = 80;

export function budgetLine(spentMinor: number, limitMinor: number): BudgetLine {
  const percent = Math.floor((spentMinor * 100) / limitMinor);
  const status: BudgetStatus = spentMinor > limitMinor ? 'over' : percent >= WARNING_PERCENT ? 'warning' : 'ok';
  return { limitMinor, spentMinor, percent, status };
}

/**
 * Which alert (if any) a change in spending causes: crossing 80% → warning, passing the limit → over.
 * Only the higher one is reported, and only if that notification is switched on.
 */
export function budgetCrossing(
  beforeMinor: number,
  afterMinor: number,
  limitMinor: number,
  settings: { notify80: boolean; notifyExceed: boolean },
): 'warning' | 'over' | null {
  const before = budgetLine(beforeMinor, limitMinor).status;
  const after = budgetLine(afterMinor, limitMinor).status;
  if (after === 'over' && before !== 'over' && settings.notifyExceed) return 'over';
  if (after === 'warning' && before === 'ok' && settings.notify80) return 'warning';
  return null;
}
