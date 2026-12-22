import { addDays, clampedDate, diffDays, diffMonths, monthKey, parseDate, shiftMonth, weekday } from './dates';
import { type BillFrequency, FREQUENCY_MONTHS } from './plan';

/**
 * "Safe to spend today" (PROJECT_PLAN §3 and §10.4). A pure function: the API gathers the
 * numbers, this decides. All amounts are minor units of the base currency (EGP piasters).
 *
 *   allowance  = expected income this cycle − bills − installments − gam'eya − goal auto-saves
 *                − big-yearly-cost reserves (sinking funds)
 *   daily      = (allowance − spent before today) ÷ days left (including today)
 *   left today = daily − spent today
 *
 * "Spent" counts everyday spending only (expense categories, minus their refunds). Bills and
 * installments are not counted again: their money was already reserved above.
 */

export type StsIncome = {
  name: string;
  /** Converted to the base currency. Null = no exchange rate yet (left out, and reported). */
  amountBaseMinor: number | null;
  currency: string;
  payDay: number | null;
  isVariable: boolean;
  paidEarlyOnWeekend: boolean;
};
export type StsBill = { amountMinor: number; frequency: BillFrequency; dueDay: number; isActive: boolean };
export type StsDebt = { instalmentMinor: number; remainingMinor: number; dueDay: number; endDate: string | null };
export type StsGameya = { name: string; monthlyMinor: number; membersCount: number; startMonth: string; myTurnMonth: string };
export type StsGoal = { autoSaveMinor: number | null; isActive: boolean };
/** A sinking fund (Ramadan, Eid, summer…): what to put aside this month, worked out by `sinkingFundStatus`. */
export type StsSinkingFund = { reserveMinor: number };

/** One money movement, already reduced to what the calculation needs. */
export type StsEvent = {
  /** Local calendar date, "YYYY-MM-DD". */
  date: string;
  /** Exact time in ms, to compare with the onboarding moment. */
  at: number;
  /** spend = everyday spending (a refund is a negative spend). income = any income. */
  kind: 'spend' | 'income';
  amountMinor: number;
};

export type SafeToSpendInput = {
  /** Today in the user's time zone. */
  today: string;
  /** When the user finished onboarding (null = not yet). */
  onboardedAt: { date: string; at: number } | null;
  /** Money in bank, cash and wallet accounts when onboarding finished. */
  startingBalanceMinor: number | null;
  /** Money in bank, cash and wallet accounts right now. */
  spendableBalanceMinor: number;
  floorMinor: number | null;
  incomes: StsIncome[];
  bills: StsBill[];
  debts: StsDebt[];
  gameyas: StsGameya[];
  goals: StsGoal[];
  sinkingFunds?: StsSinkingFund[];
  /** Spending and income of roughly the last 4 months. */
  events: StsEvent[];
};

export type SafeToSpendMode =
  /** Cycle from pay day to the next pay day. */
  | 'salary'
  /** No fixed pay day: the calendar month, based on a careful income estimate. */
  | 'monthly'
  /** Joined in the middle of a cycle: starts from the money you had then. */
  | 'firstCycle'
  /** No income at all: lives on savings; shows how many days they last. */
  | 'runway';

export type SafeToSpend = {
  mode: SafeToSpendMode;
  cycleStart: string;
  /** The next pay day / next month: the cycle ends the day before. */
  cycleEnd: string;
  daysLeft: number;
  incomeMinor: number;
  commitments: {
    billsMinor: number;
    debtsMinor: number;
    gameyasMinor: number;
    goalsMinor: number;
    /** Sinking funds. Never paused by the floor rule: these costs will come. */
    fundsMinor: number;
    totalMinor: number;
  };
  allowanceMinor: number;
  spentBeforeTodayMinor: number;
  spentTodayMinor: number;
  /** allowance − everything spent this cycle (can be negative). */
  remainingMinor: number;
  /** What you can spend per day from today. */
  dailyMinor: number;
  /** What is still safe to spend today. The big number on Home. */
  leftTodayMinor: number;
  /** How much you are over the plan (0 when fine). */
  overspentMinor: number;
  /** Goal auto-saves were skipped because the daily amount fell below your floor. */
  goalsPaused: boolean;
  /** Pay day passed but no income was recorded yet: the old cycle continues. */
  salaryLate: boolean;
  /** Gam'eya circles where this cycle is your turn to receive the payout. */
  gameyaTurns: { name: string; payoutMinor: number }[];
  /** Runway mode: days your money lasts at your usual spending. Null when unknown. */
  runwayDays: number | null;
  /** Income currencies with no exchange rate (left out of the income). */
  missingRates: string[];
};

/** Late salary: income recorded up to this many days before pay day still counts as "arrived". */
const EARLY_INCOME_DAYS = 5;
const RUNWAY_LOOKBACK_DAYS = 90;

/** The date salary arrives in a given month, after clamping (31 → 30) and the weekend rule. */
export function payDate(y: number, m: number, payDay: number, paidEarlyOnWeekend: boolean): string {
  const date = clampedDate(y, m, payDay);
  if (!paidEarlyOnWeekend) return date;
  const wd = weekday(date);
  if (wd === 5) return addDays(date, -1); // Friday → Thursday
  if (wd === 6) return addDays(date, -2); // Saturday → Thursday
  return date;
}

function payDateShifted(today: string, monthOffset: number, payDay: number, early: boolean): string {
  const { y, m } = parseDate(today);
  const shifted = shiftMonth(y, m, monthOffset);
  return payDate(shifted.y, shifted.m, payDay, early);
}

/** How many times a monthly due day falls in [from, end). */
function dueCount(dueDay: number, from: string, end: string): number {
  let count = 0;
  const { y, m } = parseDate(from);
  for (let i = 0; clampedDate(shiftMonth(y, m, i).y, shiftMonth(y, m, i).m, 1) < end; i++) {
    const month = shiftMonth(y, m, i);
    const date = clampedDate(month.y, month.m, dueDay);
    if (date >= from && date < end) count++;
  }
  return count;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

type Commitments = SafeToSpend['commitments'];

/** Everything reserved for a full cycle. */
function fullCommitments(input: SafeToSpendInput, start: string, withGoals: boolean): Commitments {
  const month = monthKey(start);
  const billsMinor = sum(
    input.bills
      .filter((b) => b.isActive)
      .map((b) => Math.ceil(b.amountMinor / FREQUENCY_MONTHS[b.frequency])),
  );
  const debtsMinor = sum(
    input.debts
      .filter((d) => d.remainingMinor > 0 && (d.endDate === null || d.endDate >= start))
      .map((d) => Math.min(d.instalmentMinor, d.remainingMinor)),
  );
  const gameyasMinor = sum(input.gameyas.filter((g) => gameyaActive(g, month)).map((g) => g.monthlyMinor));
  const goalsMinor = withGoals
    ? sum(input.goals.filter((g) => g.isActive && g.autoSaveMinor).map((g) => g.autoSaveMinor ?? 0))
    : 0;
  const fundsMinor = sum((input.sinkingFunds ?? []).map((f) => Math.max(0, f.reserveMinor)));
  return {
    billsMinor,
    debtsMinor,
    gameyasMinor,
    goalsMinor,
    fundsMinor,
    totalMinor: billsMinor + debtsMinor + gameyasMinor + goalsMinor + fundsMinor,
  };
}

/**
 * A short window (first cycle after joining, or runway): only bills and installments whose due day
 * is still ahead are reserved. Bills paid less often than monthly are reserved for the window's share.
 */
function partialCommitments(input: SafeToSpendInput, from: string, end: string): Commitments {
  const windowDays = diffDays(end, from);
  const billsMinor = sum(
    input.bills
      .filter((b) => b.isActive)
      .map((b) =>
        b.frequency === 'monthly'
          ? b.amountMinor * dueCount(b.dueDay, from, end)
          : Math.ceil((b.amountMinor / FREQUENCY_MONTHS[b.frequency] / 30) * windowDays),
      ),
  );
  const debtsMinor = sum(
    input.debts
      .filter((d) => d.remainingMinor > 0 && (d.endDate === null || d.endDate >= from))
      .map((d) => Math.min(d.instalmentMinor * dueCount(d.dueDay, from, end), d.remainingMinor)),
  );
  return { billsMinor, debtsMinor, gameyasMinor: 0, goalsMinor: 0, fundsMinor: 0, totalMinor: billsMinor + debtsMinor };
}

function gameyaActive(g: StsGameya, month: string): boolean {
  const offset = diffMonths(month, g.startMonth);
  return offset >= 0 && offset < g.membersCount;
}

export function calculateSafeToSpend(input: SafeToSpendInput): SafeToSpend {
  const { today, onboardedAt } = input;
  const missingRates = [...new Set(input.incomes.filter((i) => i.amountBaseMinor === null).map((i) => i.currency))];
  const fixed = input.incomes.filter((i) => i.payDay !== null && !i.isVariable);
  const variable = input.incomes.filter((i) => i.payDay === null || i.isVariable);
  const fixedSum = sum(fixed.map((i) => i.amountBaseMinor ?? 0));
  const variableDeclared = sum(variable.map((i) => i.amountBaseMinor ?? 0));

  const spends = input.events.filter((e) => e.kind === 'spend');
  const incomes = input.events.filter((e) => e.kind === 'income');
  const spentToday = sum(spends.filter((e) => e.date === today).map((e) => e.amountMinor));

  let mode: SafeToSpendMode;
  let start: string;
  let end: string;
  let incomeMinor: number;
  let salaryLate = false;

  if (input.incomes.length === 0) {
    // ── Runway: no income. Work from the money you have now until the end of the month.
    const { y, m } = parseDate(today);
    const next = shiftMonth(y, m, 1);
    mode = 'runway';
    start = today;
    end = clampedDate(next.y, next.m, 1);
    incomeMinor = 0;
  } else if (fixed.length > 0) {
    // ── Salary cycle: from the main pay day to the next one.
    const main = [...fixed].sort((a, b) => (b.amountBaseMinor ?? 0) - (a.amountBaseMinor ?? 0))[0]!;
    const payDay = main.payDay ?? 1;
    const thisMonth = payDateShifted(today, 0, payDay, main.paidEarlyOnWeekend);
    if (today >= thisMonth) {
      start = thisMonth;
      end = payDateShifted(today, 1, payDay, main.paidEarlyOnWeekend);
    } else {
      start = payDateShifted(today, -1, payDay, main.paidEarlyOnWeekend);
      end = thisMonth;
    }
    mode = 'salary';
    incomeMinor = fixedSum + variableDeclared;

    // Salary late: pay day came, but no income was recorded around it. The old cycle continues
    // (only for users who were already here in the old cycle).
    const arrived = incomes.some((e) => e.date >= addDays(start, -EARLY_INCOME_DAYS) && e.date <= today);
    if (onboardedAt && onboardedAt.date < start && !arrived) {
      const { y, m } = parseDate(start);
      const prev = shiftMonth(y, m, -1);
      end = start;
      start = payDate(prev.y, prev.m, payDay, main.paidEarlyOnWeekend);
      salaryLate = true;
    }
  } else {
    // ── Irregular income: the calendar month. Use the lowest of the last 3 months once we have
    // them, otherwise the user's own careful estimate — or more, if more already arrived.
    const { y, m } = parseDate(today);
    const next = shiftMonth(y, m, 1);
    mode = 'monthly';
    start = clampedDate(y, m, 1);
    end = clampedDate(next.y, next.m, 1);

    const threeMonthsAgo = shiftMonth(y, m, -3);
    let baseline = variableDeclared;
    if (onboardedAt && onboardedAt.date <= clampedDate(threeMonthsAgo.y, threeMonthsAgo.m, 1)) {
      const totals = [-3, -2, -1].map((offset) => {
        const month = shiftMonth(y, m, offset);
        const key = clampedDate(month.y, month.m, 1).slice(0, 7);
        return sum(incomes.filter((e) => monthKey(e.date) === key).map((e) => e.amountMinor));
      });
      baseline = Math.min(...totals);
    }
    const received = sum(incomes.filter((e) => e.date >= start && e.date <= today).map((e) => e.amountMinor));
    incomeMinor = Math.max(baseline, received);
  }

  // Joined in the middle of this cycle → first cycle starts from the money you had then.
  if (mode !== 'runway' && onboardedAt && onboardedAt.date > start) {
    mode = 'firstCycle';
    start = onboardedAt.date;
  }

  const daysLeft = salaryLate ? 1 : Math.max(1, diffDays(end, today));
  const month = monthKey(mode === 'salary' || mode === 'monthly' ? start : today);
  const gameyaTurns = input.gameyas
    .filter((g) => mode !== 'runway' && g.myTurnMonth === month && gameyaActive(g, month))
    .map((g) => ({ name: g.name, payoutMinor: g.monthlyMinor * g.membersCount }));

  // What was spent in this cycle before today.
  const countsInCycle = (e: StsEvent) =>
    mode === 'firstCycle' ? onboardedAt !== null && e.at >= onboardedAt.at : e.date >= start;
  const spentBeforeToday =
    mode === 'runway' ? 0 : sum(spends.filter((e) => e.date < today && countsInCycle(e)).map((e) => e.amountMinor));
  const spentTodayInCycle = mode === 'runway' ? spentToday : sum(spends.filter((e) => e.date === today && countsInCycle(e)).map((e) => e.amountMinor));

  const compute = (commitments: Commitments) => {
    let allowanceMinor: number;
    if (mode === 'runway') {
      // Today's spending already left the balance; add it back so it is counted once, as "today".
      allowanceMinor = input.spendableBalanceMinor + spentTodayInCycle - commitments.totalMinor;
    } else if (mode === 'firstCycle') {
      allowanceMinor = (input.startingBalanceMinor ?? 0) - commitments.totalMinor;
    } else {
      allowanceMinor = incomeMinor - commitments.totalMinor;
    }
    const beforeToday = allowanceMinor - spentBeforeToday;
    const dailyMinor = Math.max(0, Math.floor(beforeToday / daysLeft));
    const remainingMinor = beforeToday - spentTodayInCycle;
    return {
      commitments,
      allowanceMinor,
      dailyMinor,
      remainingMinor,
      leftTodayMinor: Math.max(0, dailyMinor - spentTodayInCycle),
      overspentMinor: Math.max(0, -remainingMinor),
    };
  };

  const partial = mode === 'runway' || mode === 'firstCycle';
  let result = compute(partial ? partialCommitments(input, start, end) : fullCommitments(input, start, true));
  let goalsPaused = false;
  // Floor rule (deck, Goals screen): if the daily amount is below your floor, skip goal auto-saves.
  if (!partial && input.floorMinor !== null && result.commitments.goalsMinor > 0 && result.dailyMinor < input.floorMinor) {
    result = compute(fullCommitments(input, start, false));
    goalsPaused = true;
  }

  let runwayDays: number | null = null;
  if (mode === 'runway') {
    const from = addDays(today, -RUNWAY_LOOKBACK_DAYS);
    const spent = sum(spends.filter((e) => e.date >= from && e.date < today).map((e) => e.amountMinor));
    const perDay = spent / RUNWAY_LOOKBACK_DAYS;
    runwayDays = perDay > 0 ? Math.max(0, Math.floor(input.spendableBalanceMinor / perDay)) : null;
  }

  return {
    mode,
    cycleStart: start,
    cycleEnd: end,
    daysLeft,
    incomeMinor,
    commitments: result.commitments,
    allowanceMinor: result.allowanceMinor,
    spentBeforeTodayMinor: spentBeforeToday,
    spentTodayMinor: spentTodayInCycle,
    remainingMinor: result.remainingMinor,
    dailyMinor: result.dailyMinor,
    leftTodayMinor: result.leftTodayMinor,
    overspentMinor: result.overspentMinor,
    goalsPaused,
    salaryLate,
    gameyaTurns,
    runwayDays,
    missingRates,
  };
}

/** GET /dashboard */
export type Dashboard = {
  baseCurrency: string;
  today: string;
  safeToSpend: SafeToSpend;
  /** Money in bank, cash and wallet accounts now (base currency). */
  spendableBalanceMinor: number;
  /** True when the plan is empty: no income, bills, installments, gam'eya or goals yet. */
  planEmpty: boolean;
};
