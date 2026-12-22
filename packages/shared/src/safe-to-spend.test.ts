import { describe, expect, it } from 'vitest';

import { addDays, dateInZone, diffDays } from './dates';
import {
  calculateSafeToSpend,
  payDate,
  type SafeToSpendInput,
  type StsEvent,
  type StsIncome,
} from './safe-to-spend';

/** EGP → piasters. */
const E = (egp: number) => Math.round(egp * 100);
const at = (date: string, time = '12:00') => new Date(`${date}T${time}:00+02:00`).getTime();
const spend = (date: string, egp: number, time?: string): StsEvent => ({ date, at: at(date, time), kind: 'spend', amountMinor: E(egp) });
const income = (date: string, egp: number): StsEvent => ({ date, at: at(date), kind: 'income', amountMinor: E(egp) });

const salary: StsIncome = {
  name: 'Salary',
  amountBaseMinor: E(25000),
  currency: 'EGP',
  payDay: 25,
  isVariable: false,
  paidEarlyOnWeekend: false,
};

/**
 * Ahmed (PROJECT_PLAN §3): salary 25,000 on the 25th.
 * Rent 8,000 + internet 500 + installment 2,500 + gam'eya 3,000 + goal 2,000 = 16,000 → allowance 9,000.
 * On 10 Jan there are 15 days left until 25 Jan → 600 a day.
 */
function ahmed(overrides: Partial<SafeToSpendInput> = {}): SafeToSpendInput {
  return {
    today: '2027-01-10',
    onboardedAt: { date: '2026-11-01', at: at('2026-11-01') },
    startingBalanceMinor: E(20000),
    spendableBalanceMinor: E(30000),
    floorMinor: null,
    incomes: [salary],
    bills: [
      { amountMinor: E(8000), frequency: 'monthly', dueDay: 1, isActive: true },
      { amountMinor: E(500), frequency: 'monthly', dueDay: 15, isActive: true },
    ],
    debts: [{ instalmentMinor: E(2500), remainingMinor: E(30000), dueDay: 20, endDate: null }],
    gameyas: [{ name: 'Family', monthlyMinor: E(3000), membersCount: 10, startMonth: '2026-06', myTurnMonth: '2027-02' }],
    goals: [{ autoSaveMinor: E(2000), isActive: true }],
    events: [income('2026-12-25', 25000)],
    ...overrides,
  };
}

describe('dates', () => {
  it('does day math across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2027-03-01', '2027-02-01')).toBe(28);
    expect(diffDays('2028-03-01', '2028-02-01')).toBe(29); // leap year
  });

  it('finds the Egyptian date of an instant', () => {
    expect(dateInZone(new Date('2026-12-20T23:30:00Z'), 'Africa/Cairo')).toBe('2026-12-21');
    expect(dateInZone(new Date('2026-12-20T21:30:00Z'), 'Africa/Cairo')).toBe('2026-12-20');
  });
});

describe('pay day', () => {
  it('moves day 29–31 to the last day of a short month', () => {
    expect(payDate(2027, 2, 31, false)).toBe('2027-02-28');
    expect(payDate(2028, 2, 30, false)).toBe('2028-02-29');
    expect(payDate(2027, 4, 31, false)).toBe('2027-04-30');
  });

  it('is paid early on Thursday when pay day is a Friday or Saturday (if the user says so)', () => {
    expect(payDate(2026, 12, 25, true)).toBe('2026-12-24'); // Friday → Thursday
    expect(payDate(2027, 9, 25, true)).toBe('2027-09-23'); // Saturday → Thursday
    expect(payDate(2026, 12, 25, false)).toBe('2026-12-25');
    expect(payDate(2027, 1, 25, true)).toBe('2027-01-25'); // Monday: unchanged
  });
});

describe('safe to spend — salary cycle', () => {
  it('matches the plan example: 9,000 over 15 days = 600 a day', () => {
    const r = calculateSafeToSpend(ahmed());
    expect(r.mode).toBe('salary');
    expect(r.cycleStart).toBe('2026-12-25');
    expect(r.cycleEnd).toBe('2027-01-25');
    expect(r.daysLeft).toBe(15);
    expect(r.commitments).toEqual({
      billsMinor: E(8500),
      debtsMinor: E(2500),
      gameyasMinor: E(3000),
      goalsMinor: E(2000),
      fundsMinor: 0,
      totalMinor: E(16000),
    });
    expect(r.allowanceMinor).toBe(E(9000));
    expect(r.dailyMinor).toBe(E(600));
    expect(r.leftTodayMinor).toBe(E(600));
  });

  it('spending today lowers today only; earlier spending lowers every day left', () => {
    const today = calculateSafeToSpend(ahmed({ events: [income('2026-12-25', 25000), spend('2027-01-10', 200)] }));
    expect(today.dailyMinor).toBe(E(600));
    expect(today.leftTodayMinor).toBe(E(400));
    expect(today.remainingMinor).toBe(E(8800));

    const before = calculateSafeToSpend(ahmed({ events: [income('2026-12-25', 25000), spend('2027-01-05', 1500)] }));
    expect(before.spentBeforeTodayMinor).toBe(E(1500));
    expect(before.dailyMinor).toBe(E(500));
  });

  it('ignores spending from the previous cycle', () => {
    const r = calculateSafeToSpend(ahmed({ events: [income('2026-12-25', 25000), spend('2026-12-24', 5000)] }));
    expect(r.spentBeforeTodayMinor).toBe(0);
  });

  it('a refund (negative spend) gives money back to the plan', () => {
    const r = calculateSafeToSpend(
      ahmed({ events: [income('2026-12-25', 25000), spend('2027-01-05', 1500), spend('2027-01-06', -300)] }),
    );
    expect(r.spentBeforeTodayMinor).toBe(E(1200));
  });

  it('overspent: shows 0 today and how much over', () => {
    const r = calculateSafeToSpend(
      ahmed({ events: [income('2026-12-25', 25000), spend('2027-01-02', 9500), spend('2027-01-10', 100)] }),
    );
    expect(r.dailyMinor).toBe(0);
    expect(r.leftTodayMinor).toBe(0);
    expect(r.remainingMinor).toBe(E(-600));
    expect(r.overspentMinor).toBe(E(600));
  });

  it('last day of the cycle: days left = 1', () => {
    const r = calculateSafeToSpend(ahmed({ today: '2027-01-24' }));
    expect(r.daysLeft).toBe(1);
    expect(r.dailyMinor).toBe(E(9000));
  });

  it('on pay day a new cycle starts (when the salary was recorded)', () => {
    const r = calculateSafeToSpend(ahmed({ today: '2027-01-25', events: [income('2027-01-25', 25000)] }));
    expect(r.cycleStart).toBe('2027-01-25');
    expect(r.cycleEnd).toBe('2027-02-25');
    expect(r.daysLeft).toBe(31);
    expect(r.salaryLate).toBe(false);
  });

  it('salary late: the old cycle continues until income is recorded', () => {
    const r = calculateSafeToSpend(ahmed({ today: '2027-01-26', events: [income('2026-12-25', 25000), spend('2027-01-20', 1000)] }));
    expect(r.salaryLate).toBe(true);
    expect(r.cycleStart).toBe('2026-12-25');
    expect(r.cycleEnd).toBe('2027-01-25');
    expect(r.daysLeft).toBe(1);
    expect(r.spentBeforeTodayMinor).toBe(E(1000));

    // Salary recorded a couple of days early also counts as arrived.
    const early = calculateSafeToSpend(ahmed({ today: '2027-01-26', events: [income('2027-01-23', 25000)] }));
    expect(early.salaryLate).toBe(false);
    expect(early.cycleStart).toBe('2027-01-25');
  });

  it('uses the biggest fixed income as the pay day, and adds every income', () => {
    const side: StsIncome = { ...salary, name: 'Side job', amountBaseMinor: E(5000), payDay: 5 };
    const freelance: StsIncome = { ...salary, name: 'Freelance', amountBaseMinor: E(3000), payDay: null, isVariable: true };
    const r = calculateSafeToSpend(ahmed({ incomes: [side, salary, freelance] }));
    expect(r.cycleStart).toBe('2026-12-25');
    expect(r.incomeMinor).toBe(E(33000));
  });

  it('leaves out income with no exchange rate, and says which currency', () => {
    const usd: StsIncome = { ...salary, name: 'Upwork', amountBaseMinor: null, currency: 'USD', payDay: null, isVariable: true };
    const r = calculateSafeToSpend(ahmed({ incomes: [salary, usd] }));
    expect(r.incomeMinor).toBe(E(25000));
    expect(r.missingRates).toEqual(['USD']);
  });
});

describe('safe to spend — commitments', () => {
  it('reserves a yearly bill as 1/12 a month and a quarterly one as 1/3', () => {
    const r = calculateSafeToSpend(
      ahmed({
        bills: [
          { amountMinor: E(12000), frequency: 'yearly', dueDay: 1, isActive: true },
          { amountMinor: E(900), frequency: 'quarterly', dueDay: 1, isActive: true },
          { amountMinor: E(999), frequency: 'monthly', dueDay: 1, isActive: false },
        ],
      }),
    );
    expect(r.commitments.billsMinor).toBe(E(1300));
  });

  it('stops reserving installments that are paid off or ended', () => {
    const r = calculateSafeToSpend(
      ahmed({
        debts: [
          { instalmentMinor: E(2500), remainingMinor: 0, dueDay: 20, endDate: null },
          { instalmentMinor: E(1000), remainingMinor: E(5000), dueDay: 20, endDate: '2026-12-01' },
          { instalmentMinor: E(1000), remainingMinor: E(400), dueDay: 20, endDate: null },
        ],
      }),
    );
    expect(r.commitments.debtsMinor).toBe(E(400));
  });

  it("gam'eya: reserved only while the circle runs, and tells you when it is your turn", () => {
    const ended = { name: 'Old', monthlyMinor: E(1000), membersCount: 3, startMonth: '2026-01', myTurnMonth: '2026-02' };
    const mine = { name: 'Work', monthlyMinor: E(2000), membersCount: 5, startMonth: '2026-10', myTurnMonth: '2026-12' };
    const r = calculateSafeToSpend(ahmed({ gameyas: [ended, mine] }));
    expect(r.commitments.gameyasMinor).toBe(E(2000));
    expect(r.gameyaTurns).toEqual([{ name: 'Work', payoutMinor: E(10000) }]);
  });

  it('pauses goal auto-saves when the daily amount falls below your floor', () => {
    const r = calculateSafeToSpend(ahmed({ floorMinor: E(700) }));
    expect(r.goalsPaused).toBe(true);
    expect(r.commitments.goalsMinor).toBe(0);
    expect(r.allowanceMinor).toBe(E(11000));
    expect(r.dailyMinor).toBe(73333); // 11,000 ÷ 15

    const fine = calculateSafeToSpend(ahmed({ floorMinor: E(500) }));
    expect(fine.goalsPaused).toBe(false);
    expect(fine.dailyMinor).toBe(E(600));
  });

  it('reserves sinking funds every cycle, and never pauses them', () => {
    const r = calculateSafeToSpend(ahmed({ sinkingFunds: [{ reserveMinor: E(1500) }], floorMinor: E(700) }));
    expect(r.commitments.fundsMinor).toBe(E(1500));
    expect(r.goalsPaused).toBe(true);
    expect(r.allowanceMinor).toBe(E(9500)); // 25,000 − 14,000 (no goals) − 1,500
  });
});

describe('safe to spend — joined in the middle of a cycle', () => {
  it('starts from the money you had, and reserves only what is still due', () => {
    const r = calculateSafeToSpend(
      ahmed({
        today: '2027-01-12',
        onboardedAt: { date: '2027-01-10', at: at('2027-01-10', '12:00') },
        startingBalanceMinor: E(5000),
        events: [spend('2027-01-10', 999, '08:00'), spend('2027-01-11', 300)],
      }),
    );
    expect(r.mode).toBe('firstCycle');
    expect(r.cycleStart).toBe('2027-01-10');
    expect(r.cycleEnd).toBe('2027-01-25');
    // Rent (due 1st) already passed; internet (15th) and the installment (20th) are still ahead.
    expect(r.commitments).toEqual({ billsMinor: E(500), debtsMinor: E(2500), gameyasMinor: 0, goalsMinor: 0, fundsMinor: 0, totalMinor: E(3000) });
    expect(r.allowanceMinor).toBe(E(2000));
    // The 999 spent before joining is already out of the starting balance.
    expect(r.spentBeforeTodayMinor).toBe(E(300));
    expect(r.daysLeft).toBe(13);
    expect(r.dailyMinor).toBe(Math.floor(E(1700) / 13)); // 130.76
  });

  it('a full cycle starts normally after the first pay day', () => {
    const r = calculateSafeToSpend(
      ahmed({ today: '2027-01-26', onboardedAt: { date: '2027-01-10', at: at('2027-01-10') }, events: [income('2027-01-25', 25000)] }),
    );
    expect(r.mode).toBe('salary');
    expect(r.cycleStart).toBe('2027-01-25');
  });
});

describe('safe to spend — irregular income', () => {
  const freelance: StsIncome = { ...salary, name: 'Freelance', amountBaseMinor: E(10000), payDay: null, isVariable: true };

  it('new user: uses the calendar month and the careful estimate (or more, if more arrived)', () => {
    const r = calculateSafeToSpend(
      ahmed({ today: '2027-01-11', onboardedAt: { date: '2026-12-01', at: at('2026-12-01') }, incomes: [freelance], events: [income('2027-01-03', 4000)] }),
    );
    expect(r.mode).toBe('monthly');
    expect(r.cycleStart).toBe('2027-01-01');
    expect(r.cycleEnd).toBe('2027-02-01');
    expect(r.daysLeft).toBe(21);
    expect(r.incomeMinor).toBe(E(10000));

    const more = calculateSafeToSpend(
      ahmed({ today: '2027-01-11', onboardedAt: { date: '2026-12-01', at: at('2026-12-01') }, incomes: [freelance], events: [income('2027-01-03', 14000)] }),
    );
    expect(more.incomeMinor).toBe(E(14000));
  });

  it('with 3 months of history: the lowest of the last 3 months', () => {
    const r = calculateSafeToSpend(
      ahmed({
        today: '2027-01-11',
        onboardedAt: { date: '2026-09-15', at: at('2026-09-15') },
        incomes: [freelance],
        events: [income('2026-10-10', 12000), income('2026-11-10', 8000), income('2026-12-10', 15000)],
      }),
    );
    expect(r.incomeMinor).toBe(E(8000));
  });

  it('salary late does not apply to irregular income', () => {
    const r = calculateSafeToSpend(ahmed({ today: '2027-01-30', incomes: [freelance], events: [] }));
    expect(r.salaryLate).toBe(false);
  });
});

describe('safe to spend — runway (no income)', () => {
  it('shows how many days the money lasts and spreads it until the end of the month', () => {
    const events = Array.from({ length: 90 }, (_, i) => spend(addDays('2027-01-11', -(i + 1)), 300));
    const r = calculateSafeToSpend(
      ahmed({ today: '2027-01-11', incomes: [], spendableBalanceMinor: E(30000), events, debts: [], goals: [], gameyas: [] }),
    );
    expect(r.mode).toBe('runway');
    expect(r.runwayDays).toBe(100);
    expect(r.cycleEnd).toBe('2027-02-01');
    expect(r.daysLeft).toBe(21);
    // Rent is due on the 1st (next month): nothing left to reserve this month except internet on the 15th.
    expect(r.commitments.billsMinor).toBe(E(500));
    expect(r.allowanceMinor).toBe(E(29500));
    expect(r.dailyMinor).toBe(Math.floor(E(29500) / 21));
  });

  it('counts what you spent today once, not twice', () => {
    const r = calculateSafeToSpend(
      ahmed({
        today: '2027-01-11',
        incomes: [],
        bills: [],
        debts: [],
        spendableBalanceMinor: E(2000), // already after today's 100
        events: [spend('2027-01-11', 100)],
      }),
    );
    expect(r.allowanceMinor).toBe(E(2100));
    expect(r.dailyMinor).toBe(E(100));
    expect(r.leftTodayMinor).toBe(0);
    expect(r.runwayDays).toBeNull();
  });
});
