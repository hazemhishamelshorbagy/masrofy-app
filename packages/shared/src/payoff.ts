/**
 * Paying off debts. Pure math, all amounts in minor units.
 * Interest is yearly, in basis points (24% = 2400), charged monthly on what is left.
 * Most Egyptian shop installments and BNPL (valU, Contact…) have the interest already inside the
 * instalment, so their rate is 0: paying extra simply ends them sooner.
 */

export type PayoffDebt = { balanceMinor: number; paymentMinor: number; interestRateBps: number | null };
export type PayoffResult = { months: number; totalInterestMinor: number };

/** No plan longer than 50 years: past that we say "never". */
const MAX_MONTHS = 600;

const monthlyRate = (bps: number | null) => (bps ?? 0) / 10_000 / 12;

/** How long one debt takes at a fixed monthly payment. Null = the payment never covers the interest. */
export function payoffTime(debt: PayoffDebt): PayoffResult | null {
  let balance = debt.balanceMinor;
  let interest = 0;
  let months = 0;
  const rate = monthlyRate(debt.interestRateBps);
  while (balance > 0) {
    if (months >= MAX_MONTHS) return null;
    const charge = Math.round(balance * rate);
    if (charge >= debt.paymentMinor) return null;
    balance += charge;
    interest += charge;
    balance -= Math.min(debt.paymentMinor, balance);
    months++;
  }
  return { months, totalInterestMinor: interest };
}

/** "Paying 1,000 extra each month ends it N months sooner and saves X in interest." */
export function extraPaymentEffect(debt: PayoffDebt, extraMinor: number) {
  const now = payoffTime(debt);
  const faster = payoffTime({ ...debt, paymentMinor: debt.paymentMinor + Math.max(0, extraMinor) });
  return {
    now,
    faster,
    monthsSaved: now && faster ? now.months - faster.months : null,
    interestSavedMinor: now && faster ? now.totalInterestMinor - faster.totalInterestMinor : null,
  };
}

export type PayoffStrategy = 'avalanche' | 'snowball';

export type PlanDebt = PayoffDebt & { id: string };

export type PayoffPlan = {
  months: number;
  totalInterestMinor: number;
  /** In the order they get paid off, with the month (1 = next month) each one ends. */
  order: { id: string; month: number }[];
};

/**
 * Pay every debt's normal instalment, and put the extra money on one debt at a time.
 * When a debt ends, its instalment joins the extra ("rolls over").
 *   avalanche: highest interest first — the least interest overall.
 *   snowball:  smallest balance first — the quickest first win.
 */
export function payoffPlan(debts: PlanDebt[], extraMinor: number, strategy: PayoffStrategy): PayoffPlan | null {
  const live = debts
    .filter((d) => d.balanceMinor > 0)
    .map((d) => ({ ...d, balance: d.balanceMinor, rate: monthlyRate(d.interestRateBps) }));
  const priority = [...live].sort((a, b) =>
    strategy === 'avalanche'
      ? (b.interestRateBps ?? 0) - (a.interestRateBps ?? 0) || a.balanceMinor - b.balanceMinor
      : a.balanceMinor - b.balanceMinor || (b.interestRateBps ?? 0) - (a.interestRateBps ?? 0),
  );
  const budget = live.reduce((s, d) => s + d.paymentMinor, 0) + Math.max(0, extraMinor);
  const order: PayoffPlan['order'] = [];
  let interest = 0;
  let month = 0;

  while (live.some((d) => d.balance > 0)) {
    if (month >= MAX_MONTHS) return null;
    month++;
    const before = live.reduce((s, d) => s + Math.max(0, d.balance), 0);
    let money = budget;
    for (const d of live) {
      if (d.balance <= 0) continue;
      const charge = Math.round(d.balance * d.rate);
      d.balance += charge;
      interest += charge;
    }
    // Normal instalments first…
    for (const d of live) {
      if (d.balance <= 0) continue;
      const pay = Math.min(d.paymentMinor, d.balance, money);
      d.balance -= pay;
      money -= pay;
    }
    // …then everything left goes to the first debt in line.
    for (const d of priority) {
      if (money <= 0) break;
      if (d.balance <= 0) continue;
      const pay = Math.min(d.balance, money);
      d.balance -= pay;
      money -= pay;
    }
    for (const d of live) {
      if (d.balance <= 0 && !order.some((o) => o.id === d.id)) order.push({ id: d.id, month });
    }
    // The total did not go down: the payments can't keep up with the interest.
    if (live.reduce((s, d) => s + Math.max(0, d.balance), 0) >= before) return null;
  }
  return { months: month, totalInterestMinor: interest, order };
}
