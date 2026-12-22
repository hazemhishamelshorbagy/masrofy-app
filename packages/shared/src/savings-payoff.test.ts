import { describe, expect, it } from 'vitest';

import { futureCost, inflationView, todaysValue } from './inflation';
import { extraPaymentEffect, payoffPlan, payoffTime } from './payoff';
import { goalProgress, sinkingFundStatus } from './savings';

const E = (egp: number) => egp * 100;

describe('goal progress', () => {
  const car = { targetMinor: E(300_000), targetDate: '2028-12-01', autoSaveMinor: E(5000) };

  it('says how much to save each month to make the date', () => {
    const p = goalProgress(car, E(60_000), '2027-01-10');
    expect(p).toMatchObject({ percent: 20, remainingMinor: E(240_000), monthsLeft: 23, reached: false });
    expect(p.monthlyNeededMinor).toBe(Math.ceil(E(240_000) / 23)); // ≈ 10,435
    expect(p.projectedMonth).toBe('2031-01'); // 240,000 ÷ 5,000 = 48 months
    expect(p.onTrack).toBe(false);
  });

  it('is on track when the auto-save is enough, and done when reached', () => {
    expect(goalProgress({ ...car, autoSaveMinor: E(12_000) }, E(60_000), '2027-01-10').onTrack).toBe(true);
    const done = goalProgress(car, E(310_000), '2027-01-10');
    expect(done).toMatchObject({ reached: true, percent: 100, remainingMinor: 0, monthlyNeededMinor: 0, projectedMonth: null, onTrack: true });
  });

  it('handles no date, and a date that already passed', () => {
    const free = goalProgress({ targetMinor: E(10_000), targetDate: null, autoSaveMinor: null }, E(2500), '2027-01-10');
    expect(free).toMatchObject({ percent: 25, monthsLeft: null, monthlyNeededMinor: null, projectedMonth: null, onTrack: null });
    const late = goalProgress({ ...car, targetDate: '2026-12-01' }, E(60_000), '2027-01-10');
    expect(late).toMatchObject({ monthsLeft: 0, monthlyNeededMinor: E(240_000), onTrack: false });
  });
});

describe('sinking funds', () => {
  const eid = { amountMinor: E(3000), dueDate: '2027-03-20', repeatsYearly: true, isActive: true };

  it('spreads what is missing over the months left', () => {
    const s = sinkingFundStatus(eid, [{ amountMinor: E(1000), date: '2026-12-01' }], '2027-01-10');
    expect(s).toMatchObject({ dueDate: '2027-03-20', savedMinor: E(1000), monthsLeft: 2, reserveMinor: E(1000), percent: 33, passed: false });
  });

  it('rolls a yearly fund to next year and starts counting again', () => {
    const entries = [
      { amountMinor: E(3000), date: '2027-02-01' },
      { amountMinor: E(-2800), date: '2027-03-19' }, // the clothes
      { amountMinor: E(500), date: '2027-04-01' },
    ];
    const s = sinkingFundStatus(eid, entries, '2027-04-10');
    expect(s).toMatchObject({ dueDate: '2028-03-20', savedMinor: E(500), monthsLeft: 11 });
    expect(s.reserveMinor).toBe(Math.ceil(E(2500) / 11));
  });

  it('a one-time fund stops reserving after its date; a paused fund reserves nothing', () => {
    expect(sinkingFundStatus({ ...eid, repeatsYearly: false }, [], '2027-04-10')).toMatchObject({ passed: true, reserveMinor: 0 });
    expect(sinkingFundStatus({ ...eid, isActive: false }, [], '2027-01-10').reserveMinor).toBe(0);
    // Due this month: everything missing, now.
    expect(sinkingFundStatus(eid, [], '2027-03-05')).toMatchObject({ monthsLeft: 1, reserveMinor: E(3000) });
  });
});

describe('paying off debts', () => {
  it('no interest: balance ÷ payment', () => {
    expect(payoffTime({ balanceMinor: E(30_000), paymentMinor: E(2500), interestRateBps: null })).toEqual({ months: 12, totalInterestMinor: 0 });
    expect(payoffTime({ balanceMinor: E(30_001), paymentMinor: E(2500), interestRateBps: 0 })?.months).toBe(13);
  });

  it('with interest: longer, and extra money saves months and interest', () => {
    const loan = { balanceMinor: E(100_000), paymentMinor: E(5000), interestRateBps: 2400 }; // 2% a month
    const now = payoffTime(loan);
    expect(now?.months).toBe(26);
    expect(now?.totalInterestMinor).toBeGreaterThan(E(25_000));
    const effect = extraPaymentEffect(loan, E(2000));
    expect(effect.faster?.months).toBe(17); // n = −ln(1 − rB/P) ÷ ln(1 + r)
    expect(effect.monthsSaved).toBe(9);
    expect(effect.interestSavedMinor).toBeGreaterThan(E(7000));
  });

  it('never ends when the payment does not cover the interest', () => {
    expect(payoffTime({ balanceMinor: E(100_000), paymentMinor: E(1000), interestRateBps: 2400 })).toBeNull();
    expect(extraPaymentEffect({ balanceMinor: E(100_000), paymentMinor: E(1000), interestRateBps: 2400 }, 0).monthsSaved).toBeNull();
  });

  it('avalanche pays the expensive debt first; snowball the small one; both roll payments over', () => {
    const debts = [
      { id: 'card', balanceMinor: E(20_000), paymentMinor: E(1000), interestRateBps: 3600 },
      { id: 'valU', balanceMinor: E(15_000), paymentMinor: E(1000), interestRateBps: 0 },
    ];
    const avalanche = payoffPlan(debts, E(2000), 'avalanche')!;
    const snowball = payoffPlan(debts, E(2000), 'snowball')!;
    expect(avalanche.order[0]?.id).toBe('card');
    expect(snowball.order[0]?.id).toBe('valU');
    expect(avalanche.totalInterestMinor).toBeLessThan(snowball.totalInterestMinor);
    // Without extra money, each just runs at its own pace.
    const plain = payoffPlan(debts, 0, 'avalanche')!;
    expect(plain.months).toBeGreaterThan(avalanche.months);
    expect(payoffPlan([{ id: 'x', balanceMinor: E(100_000), paymentMinor: E(1000), interestRateBps: 2400 }], 0, 'snowball')).toBeNull();
  });
});

describe('inflation', () => {
  it('grows a price and shrinks old money', () => {
    expect(futureCost(E(100_000), 1500, 2)).toBe(E(132_250)); // 1.15²
    expect(todaysValue(E(115_000), 1500, 1)).toBe(E(100_000));
  });

  it('shows the target in future prices and what savings lost', () => {
    const v = inflationView(
      { targetMinor: E(300_000), targetDate: '2029-01-10' },
      [{ amountMinor: E(50_000), date: '2026-01-10' }],
      1000,
      '2027-01-10',
    );
    expect(v.targetThenMinor).toBe(Math.round(E(300_000) * 1.1 ** (731 / 365.25)));
    expect(v.savedTodayValueMinor).toBe(Math.round(E(50_000) / 1.1 ** (365 / 365.25)));
    expect(v.lostMinor).toBe(E(50_000) - v.savedTodayValueMinor);
  });
});
