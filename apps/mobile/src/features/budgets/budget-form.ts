import type { Budget, BudgetInput } from '@masrofy/shared';
import { parseAmount } from '@masrofy/shared';

import { minorToInput } from '@/lib/format';

/** What the edit screen holds: amounts as typed text. Empty = no limit. */
export type BudgetDraft = {
  total: string;
  notify80: boolean;
  notifyExceed: boolean;
  categories: Record<string, string>;
};

export function draftFromBudget(budget: Budget | undefined): BudgetDraft {
  return {
    total: budget?.total ? minorToInput(budget.total.limitMinor, 2) : '',
    notify80: budget?.notify80 ?? true,
    notifyExceed: budget?.notifyExceed ?? true,
    categories: Object.fromEntries((budget?.categories ?? []).map((c) => [c.categoryId, minorToInput(c.limitMinor, 2)])),
  };
}

/** Turn the draft into the API input. Returns the ids of fields that are not valid amounts. */
export function budgetInputFromDraft(draft: BudgetDraft): { input?: BudgetInput; invalid: string[] } {
  const invalid: string[] = [];
  const amount = (key: string, text: string): number | null => {
    if (!text.trim()) return null;
    const value = parseAmount(text, 'EGP');
    if (value === null || value <= 0) invalid.push(key);
    return value;
  };
  const total = amount('total', draft.total);
  const categoryLimits = Object.entries(draft.categories)
    .map(([categoryId, text]) => ({ categoryId, limitMinor: amount(categoryId, text) }))
    .filter((l): l is { categoryId: string; limitMinor: number } => l.limitMinor !== null && l.limitMinor > 0);
  if (invalid.length) return { invalid };
  return {
    invalid,
    input: { totalLimitMinor: total, notify80: draft.notify80, notifyExceed: draft.notifyExceed, categoryLimits },
  };
}
