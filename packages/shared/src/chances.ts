/**
 * Personal chances: money tips found in the user's own data (no market prices, no risk).
 * Pure functions: the API gathers the numbers, this file decides what is worth saying.
 * All amounts are minor units in the base currency.
 */
import { addDays, daysInMonth, diffDays, shiftMonth } from './dates';
import type { MarketChance, SafeToInvestLock } from './invest';
import { extraPaymentEffect } from './payoff';

export const CHANCE_KINDS = [
  'emergency_fund',
  'zakat_due',
  'gameya_turn',
  'overspend',
  'debt_extra',
  'budget_surplus',
  'idle_cash',
  'bill_increase',
  'duplicate_subscriptions',
] as const;
export type ChanceKind = (typeof CHANCE_KINDS)[number];

/** Where the card's button goes. */
export type ChanceAction = 'new_emergency_goal' | 'zakat' | 'goals' | 'goal' | 'spending' | 'debt' | 'subscriptions' | 'plan';

export type Chance = {
  /** Stable, so "Not now" can hide it: "overspend:eating_out:2026-12". */
  id: string;
  kind: ChanceKind;
  /** The card's main number: money to save, set aside or put to work. */
  amountMinor: number;
  /** Values for the text. Keys ending in "Minor" are amounts, "Bps" are rates, "Date" are dates. */
  params: Record<string, string | number>;
  action: ChanceAction;
  /** The goal, debt… the button opens, if any. */
  refId: string | null;
  /** Higher first. */
  score: number;
};

/** What GET /chances returns. */
export type ChancesOverview = {
  today: string;
  baseCurrency: string;
  chances: Chance[];
  /** Chances the user hid with "Not now" that would still show. */
  hiddenCount: number;
  /** Market chances for this user, ranked (empty while locked). */
  market: MarketChance[];
  /** Why market chances are held back, when there are some. */
  marketLock: SafeToInvestLock | null;
  safeToInvestMinor: number;
};

/** Categories of fixed bills: they don't count as "spending faster than usual". */
export const BILL_CATEGORY_IDS = [
  'housing',
  'utilities',
  'telecom',
  'school_fees',
  'subscriptions',
  'insurance',
  'installments',
  'household_help',
] as const;
/** Bills whose amount changes from month to month, so a jump is worth a look. */
const VARYING_BILLS = new Set(['utilities', 'telecom']);
/** Subscriptions people often hold twice by accident. */
const DOUBLE_TEMPLATES = new Set(['streaming', 'music']);

const SCORES: Record<ChanceKind, number> = {
  emergency_fund: 100,
  zakat_due: 90,
  gameya_turn: 85,
  overspend: 80,
  debt_extra: 70,
  budget_surplus: 65,
  idle_cash: 60,
  bill_increase: 55,
  duplicate_subscriptions: 50,
};

const EGP = (n: number) => n * 100;
/** Round up to a whole step (e.g. 1,000 EGP) so suggestions read like round numbers. */
const roundUp = (amount: number, step: number) => Math.ceil(amount / step) * step;
/** "About 7,900 a month" reads better than 7,916.67. */
const about = (amount: number) => Math.round(amount / EGP(100)) * EGP(100);

export type ChancesInput = {
  today: string;
  /** Spending (expenses − refunds) per month and category: this month and at least the 3 before. */
  spending: { month: string; categoryId: string; amountMinor: number }[];
  /** Money in bank, cash and wallet accounts now. */
  liquidMinor: number;
  /** Put aside in goals and yearly-cost funds (it sits inside the accounts). */
  savedMinor: number;
  inflationRateBps: number | null;
  goals: { id: string; type: string; name: string; isActive: boolean }[];
  debts: { id: string; name: string; instalmentMinor: number; remainingMinor: number; interestRateBps: number | null }[];
  gameyas: { id: string; name: string; monthlyMinor: number; membersCount: number; myTurnMonth: string }[];
  bills: { id: string; name: string; templateId: string | null; amountMinor: number; frequency: string; isActive: boolean }[];
  /** Last month's total budget, if there was one. */
  lastMonthBudget: { limitMinor: number; spentMinor: number } | null;
  /** Only when zakat is on and there is something left to pay. */
  zakat: { leftMinor: number; dueDate: string | null; monthlySetAsideMinor: number } | null;
};

const monthOf = (date: string) => date.slice(0, 7);
function monthsBefore(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const p = shiftMonth(y, m, -n);
  return `${p.y}-${String(p.m).padStart(2, '0')}`;
}

/** Spending per category and month, plus the last 3 full months. */
function spendingTable(input: ChancesInput) {
  const thisMonth = monthOf(input.today);
  const full = [1, 2, 3].map((n) => monthsBefore(thisMonth, n));
  const cell = new Map<string, number>();
  for (const s of input.spending) {
    const key = `${s.month}|${s.categoryId}`;
    cell.set(key, (cell.get(key) ?? 0) + s.amountMinor);
  }
  const get = (month: string, categoryId: string) => cell.get(`${month}|${categoryId}`) ?? 0;
  const categories = [...new Set(input.spending.map((s) => s.categoryId))];
  const monthTotal = (month: string) => categories.reduce((sum, c) => sum + get(month, c), 0);
  // A typical month: the average of the last 3 full months that had any spending.
  const recorded = full.map(monthTotal).filter((t) => t > 0);
  const typicalMonthMinor = recorded.length ? Math.round(recorded.reduce((a, b) => a + b, 0) / recorded.length) : 0;
  return { thisMonth, full, get, categories, typicalMonthMinor };
}

function emergencyFund(input: ChancesInput, typicalMonthMinor: number): Chance[] {
  if (typicalMonthMinor <= 0) return [];
  if (input.goals.some((g) => g.isActive && g.type === 'emergency')) return [];
  const target = roundUp(typicalMonthMinor * 3, EGP(1000));
  return [
    {
      id: 'emergency_fund',
      kind: 'emergency_fund',
      amountMinor: target,
      params: { monthMinor: about(typicalMonthMinor), months: 3 },
      action: 'new_emergency_goal',
      refId: null,
      score: SCORES.emergency_fund,
    },
  ];
}

function zakatDue(input: ChancesInput): Chance[] {
  const z = input.zakat;
  if (!z || z.leftMinor <= 0 || !z.dueDate) return [];
  const days = diffDays(z.dueDate, input.today);
  if (days < 0 || days > 90) return [];
  return [
    {
      id: `zakat_due:${z.dueDate}`,
      kind: 'zakat_due',
      amountMinor: z.leftMinor,
      params: { days, dueDate: z.dueDate, monthlyMinor: z.monthlySetAsideMinor },
      action: 'zakat',
      refId: null,
      score: SCORES.zakat_due + (days <= 30 ? 5 : 0),
    },
  ];
}

function gameyaTurn(input: ChancesInput): Chance[] {
  const thisMonth = monthOf(input.today);
  const next = monthsBefore(thisMonth, -1);
  return input.gameyas
    .filter((g) => g.myTurnMonth === thisMonth || g.myTurnMonth === next)
    .map((g) => ({
      id: `gameya_turn:${g.id}:${g.myTurnMonth}`,
      kind: 'gameya_turn' as const,
      amountMinor: g.monthlyMinor * g.membersCount,
      params: { name: g.name, month: g.myTurnMonth, when: g.myTurnMonth === thisMonth ? 'this' : 'next' },
      action: 'goals' as const,
      refId: g.id,
      score: SCORES.gameya_turn,
    }));
}

/** "Eating out is going 30% faster than usual: spend 120 a day less to stay at your normal." */
function overspend(input: ChancesInput, t: ReturnType<typeof spendingTable>): Chance[] {
  const [y, m] = t.thisMonth.split('-').map(Number) as [number, number];
  const day = Number(input.today.slice(8));
  const monthDays = daysInMonth(y, m);
  const daysLeft = monthDays - day;
  // Too early in the month to tell, or too late to change anything.
  if (day < 7 || daysLeft < 3) return [];
  const bills = new Set<string>(BILL_CATEGORY_IDS);
  const found: Chance[] = [];
  for (const categoryId of t.categories) {
    if (bills.has(categoryId)) continue;
    const history = t.full.map((month) => t.get(month, categoryId));
    if (history.filter((v) => v > 0).length < 2) continue;
    const usual = Math.round(history.reduce((a, b) => a + b, 0) / history.length);
    const spent = t.get(t.thisMonth, categoryId);
    const projected = Math.round((spent / day) * monthDays);
    const extra = projected - usual;
    if (usual <= 0 || projected < usual * 1.2 || extra < EGP(300)) continue;
    const left = usual - spent;
    found.push({
      id: `overspend:${categoryId}:${t.thisMonth}`,
      kind: 'overspend',
      amountMinor: extra,
      params: {
        categoryId,
        percent: Math.round((projected / usual - 1) * 100),
        usualMinor: usual,
        spentMinor: spent,
        // Spend this much less a day for the rest of the month to end at the usual amount.
        cutPerDayMinor: left > 0 ? Math.max(0, Math.round(spent / day - left / daysLeft)) : 0,
        over: left > 0 ? 0 : 1,
      },
      action: 'spending',
      refId: null,
      score: SCORES.overspend,
    });
  }
  return found.sort((a, b) => b.amountMinor - a.amountMinor).slice(0, 2);
}

/** "Utilities were 35% higher last month than the 3 months before." */
function billIncrease(t: ReturnType<typeof spendingTable>): Chance[] {
  const [last, ...before] = [t.full[0]!, ...t.full.slice(1), monthsBefore(t.full[0]!, 3)];
  const found: Chance[] = [];
  for (const categoryId of t.categories) {
    if (!VARYING_BILLS.has(categoryId)) continue;
    const history = before.map((month) => t.get(month, categoryId));
    if (history.filter((v) => v > 0).length < 2) continue;
    const usual = Math.round(history.reduce((a, b) => a + b, 0) / history.length);
    const now = t.get(last, categoryId);
    if (usual <= 0 || now < usual * 1.2 || now - usual < EGP(50)) continue;
    found.push({
      id: `bill_increase:${categoryId}:${last}`,
      kind: 'bill_increase',
      amountMinor: now - usual,
      params: { categoryId, month: last, percent: Math.round((now / usual - 1) * 100), lastMinor: now, usualMinor: usual },
      action: 'spending',
      refId: null,
      score: SCORES.bill_increase,
    });
  }
  return found;
}

/** "You stayed 1,200 under last month's budget: move it to your car goal?" (first half of the month) */
function budgetSurplus(input: ChancesInput, t: ReturnType<typeof spendingTable>): Chance[] {
  const b = input.lastMonthBudget;
  if (!b || Number(input.today.slice(8)) > 15) return [];
  const surplus = b.limitMinor - b.spentMinor;
  if (surplus < EGP(200)) return [];
  const goal = input.goals.find((g) => g.isActive && g.type !== 'emergency') ?? input.goals.find((g) => g.isActive);
  return [
    {
      id: `budget_surplus:${t.full[0]}`,
      kind: 'budget_surplus',
      amountMinor: surplus,
      params: { month: t.full[0]!, goal: goal?.name ?? '' },
      action: goal ? 'goal' : 'goals',
      refId: goal?.id ?? null,
      score: SCORES.budget_surplus,
    },
  ];
}

/** The debt where extra money saves the most interest. Interest-free installments only end sooner, so they're skipped. */
function debtExtra(input: ChancesInput): Chance[] {
  let best: Chance | null = null;
  for (const d of input.debts) {
    if (d.remainingMinor <= 0 || !d.interestRateBps || d.interestRateBps <= 0) continue;
    const extra = Math.max(EGP(500), roundUp(d.instalmentMinor / 4, EGP(100)));
    const effect = extraPaymentEffect(
      { balanceMinor: d.remainingMinor, paymentMinor: d.instalmentMinor, interestRateBps: d.interestRateBps },
      extra,
    );
    if (!effect.monthsSaved || effect.monthsSaved < 1 || !effect.interestSavedMinor || effect.interestSavedMinor < EGP(100)) continue;
    if (best && best.amountMinor >= effect.interestSavedMinor) continue;
    best = {
      id: `debt_extra:${d.id}`,
      kind: 'debt_extra',
      amountMinor: effect.interestSavedMinor,
      params: { name: d.name, extraMinor: extra, months: effect.monthsSaved, rateBps: d.interestRateBps },
      action: 'debt',
      refId: d.id,
      score: SCORES.debt_extra,
    };
  }
  return best ? [best] : [];
}

/** Money beyond a month of spending that isn't put aside for anything. */
function idleCash(input: ChancesInput, typicalMonthMinor: number): Chance[] {
  if (typicalMonthMinor <= 0) return [];
  const idle = input.liquidMinor - input.savedMinor - typicalMonthMinor;
  if (idle < EGP(20_000) || idle < typicalMonthMinor / 2) return [];
  const amount = Math.floor(idle / EGP(1000)) * EGP(1000);
  const rate = input.inflationRateBps;
  return [
    {
      id: 'idle_cash',
      kind: 'idle_cash',
      amountMinor: amount,
      params: {
        monthMinor: about(typicalMonthMinor),
        ...(rate ? { rateBps: rate, lossMinor: Math.round((amount * rate) / 10_000) } : {}),
      },
      action: 'goals',
      refId: null,
      score: SCORES.idle_cash,
    },
  ];
}

/** Two streaming (or music) subscriptions at once. */
function duplicateSubscriptions(input: ChancesInput): Chance[] {
  const groups = new Map<string, typeof input.bills>();
  for (const b of input.bills) {
    if (!b.isActive || !b.templateId || !DOUBLE_TEMPLATES.has(b.templateId)) continue;
    groups.set(b.templateId, [...(groups.get(b.templateId) ?? []), b]);
  }
  const months: Record<string, number> = { monthly: 1, bimonthly: 2, quarterly: 3, yearly: 12 };
  return [...groups.entries()]
    .filter(([, list]) => list.length >= 2)
    .map(([templateId, list]) => {
      const monthly = list.reduce((s, b) => s + Math.round(b.amountMinor / (months[b.frequency] ?? 1)), 0);
      return {
        id: `duplicate_subscriptions:${templateId}`,
        kind: 'duplicate_subscriptions' as const,
        amountMinor: monthly * 12,
        params: { templateId, count: list.length, names: list.map((b) => b.name).join(', '), monthlyMinor: monthly },
        action: 'subscriptions' as const,
        refId: null,
        score: SCORES.duplicate_subscriptions,
      };
    });
}

/** Every personal chance worth showing today, best first. */
export function personalChances(input: ChancesInput): Chance[] {
  const t = spendingTable(input);
  return [
    ...emergencyFund(input, t.typicalMonthMinor),
    ...zakatDue(input),
    ...gameyaTurn(input),
    ...overspend(input, t),
    ...debtExtra(input),
    ...budgetSurplus(input, t),
    ...idleCash(input, t.typicalMonthMinor),
    ...billIncrease(t),
    ...duplicateSubscriptions(input),
  ].sort((a, b) => b.score - a.score || b.amountMinor - a.amountMinor);
}

/** The first month whose spending the engine reads, for a given day. */
export function chancesFromMonth(today: string): string {
  return monthsBefore(monthOf(today), 4);
}

/** Until when "Not now" hides a chance. */
export const CHANCE_SNOOZE_DAYS = 30;
export const snoozeUntil = (today: string) => addDays(today, CHANCE_SNOOZE_DAYS);

/** A usual month of spending: the average of the last 3 full months that had any. */
export function typicalMonthMinor(today: string, spending: ChancesInput['spending']): number {
  return spendingTable({ today, spending } as ChancesInput).typicalMonthMinor;
}
