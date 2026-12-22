import { describe, expect, it } from 'vitest';

import { type ChancesInput, chancesFromMonth, personalChances } from './chances';

const E = (n: number) => n * 100;
const base: ChancesInput = {
  today: '2026-12-15',
  spending: [],
  liquidMinor: 0,
  savedMinor: 0,
  inflationRateBps: null,
  goals: [{ id: 'g-em', type: 'emergency', name: 'Emergency', isActive: true }],
  debts: [],
  gameyas: [],
  bills: [],
  lastMonthBudget: null,
  zakat: null,
};
/** Same spending in Sep, Oct and Nov. */
const usual = (categoryId: string, amount: number) =>
  ['2026-08', '2026-09', '2026-10', '2026-11'].map((month) => ({ month, categoryId, amountMinor: amount }));
const kinds = (input: Partial<ChancesInput>) => personalChances({ ...base, ...input }).map((c) => c.kind);

describe('personal chances', () => {
  it('finds nothing in an empty plan', () => {
    expect(personalChances(base)).toEqual([]);
  });

  it('suggests an emergency fund of 3 months of spending, rounded up', () => {
    const [c] = personalChances({ ...base, goals: [], spending: usual('food', E(6200)) });
    expect(c).toMatchObject({ kind: 'emergency_fund', amountMinor: E(19_000), action: 'new_emergency_goal' });
    expect(kinds({ spending: usual('food', E(6200)) })).not.toContain('emergency_fund');
  });

  it('warns when a category is going much faster than usual, with a daily cut', () => {
    // Usual 3,000 a month; 2,500 by the 15th of a 31-day month → about 5,167 by the end.
    const spending = [...usual('eating_out', E(3000)), { month: '2026-12', categoryId: 'eating_out', amountMinor: E(2500) }];
    const c = personalChances({ ...base, spending }).find((x) => x.kind === 'overspend');
    expect(c).toMatchObject({ id: 'overspend:eating_out:2026-12', params: { percent: 72, usualMinor: E(3000), over: 0 } });
    // 500 left for 16 days ≈ 31 a day, instead of 167 a day now.
    expect(c?.params.cutPerDayMinor).toBe(13_542);
    // Too early in the month, or a normal pace: nothing.
    expect(kinds({ spending, today: '2026-12-05' })).not.toContain('overspend');
    expect(kinds({ spending: [...usual('eating_out', E(3000)), { month: '2026-12', categoryId: 'eating_out', amountMinor: E(1500) }] })).toEqual([]);
  });

  it('ignores fixed bills for overspending but flags a jump in a varying bill', () => {
    const spending = [
      ...usual('housing', E(8000)).slice(0, 3),
      { month: '2026-12', categoryId: 'housing', amountMinor: E(8000) },
      ...usual('utilities', E(800)).slice(0, 3),
      { month: '2026-11', categoryId: 'utilities', amountMinor: E(1100) },
    ];
    const list = personalChances({ ...base, spending });
    expect(list.map((c) => c.kind)).toEqual(['bill_increase']);
    expect(list[0]).toMatchObject({ amountMinor: E(300), params: { categoryId: 'utilities', percent: 38, month: '2026-11' } });
  });

  it('picks the debt where extra money saves the most interest, skipping interest-free ones', () => {
    const debts = [
      { id: 'valu', name: 'valU', instalmentMinor: E(1000), remainingMinor: E(10_000), interestRateBps: null },
      { id: 'loan', name: 'Bank loan', instalmentMinor: E(4000), remainingMinor: E(90_000), interestRateBps: 2400 },
    ];
    const [c] = personalChances({ ...base, debts });
    expect(c).toMatchObject({ kind: 'debt_extra', refId: 'loan', params: { extraMinor: E(1000) } });
    expect(Number(c?.params.months)).toBeGreaterThan(0);
    expect(c?.amountMinor).toBeGreaterThan(E(1000));
  });

  it('shows a gam’eya turn this month or next, with the payout', () => {
    const gameyas = [{ id: 'gm', name: 'Work', monthlyMinor: E(2000), membersCount: 10, myTurnMonth: '2027-01' }];
    expect(personalChances({ ...base, gameyas })[0]).toMatchObject({ kind: 'gameya_turn', amountMinor: E(20_000), params: { when: 'next' } });
    expect(kinds({ gameyas: [{ ...gameyas[0]!, myTurnMonth: '2027-03' }] })).toEqual([]);
  });

  it('offers last month’s budget surplus to a goal in the first half of the month', () => {
    const goals = [...base.goals, { id: 'car', type: 'car', name: 'Car', isActive: true }];
    const lastMonthBudget = { limitMinor: E(10_000), spentMinor: E(8800) };
    expect(personalChances({ ...base, goals, lastMonthBudget })[0]).toMatchObject({
      kind: 'budget_surplus',
      amountMinor: E(1200),
      action: 'goal',
      refId: 'car',
      params: { goal: 'Car', month: '2026-11' },
    });
    expect(kinds({ goals, lastMonthBudget, today: '2026-12-20' })).toEqual([]);
  });

  it('finds money beyond a month of spending that has no job, with the inflation loss', () => {
    const input = { spending: usual('food', E(10_000)), liquidMinor: E(85_000), savedMinor: E(30_000), inflationRateBps: 1300 };
    const c = personalChances({ ...base, ...input }).find((x) => x.kind === 'idle_cash');
    // 85,000 − 30,000 saved − 10,000 for the month = 45,000
    expect(c).toMatchObject({ amountMinor: E(45_000), params: { lossMinor: E(5850), rateBps: 1300 } });
    expect(kinds({ ...input, liquidMinor: E(50_000) })).not.toContain('idle_cash');
  });

  it('spots two streaming subscriptions', () => {
    const bills = ['Netflix', 'Shahid'].map((name, i) => ({
      id: String(i),
      name,
      templateId: 'streaming',
      amountMinor: E(200),
      frequency: 'monthly',
      isActive: true,
    }));
    expect(personalChances({ ...base, bills })[0]).toMatchObject({
      kind: 'duplicate_subscriptions',
      amountMinor: E(4800),
      params: { count: 2, names: 'Netflix, Shahid', monthlyMinor: E(400) },
    });
  });

  it('reminds of zakat due within 90 days and ranks it high', () => {
    const zakat = { leftMinor: E(9500), dueDate: '2027-01-20', monthlySetAsideMinor: E(4750) };
    const list = personalChances({ ...base, zakat, bills: [] });
    expect(list[0]).toMatchObject({ kind: 'zakat_due', id: 'zakat_due:2027-01-20', params: { days: 36 } });
    expect(kinds({ zakat: { ...zakat, dueDate: '2027-05-20' } })).toEqual([]);
  });

  it('reads 4 full months back', () => {
    expect(chancesFromMonth('2026-12-15')).toBe('2026-08');
  });
});
