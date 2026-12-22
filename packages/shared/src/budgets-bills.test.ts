import { describe, expect, it } from 'vitest';

import { nextDueDate, upcomingBills } from './bills';
import { budgetCrossing, budgetInputSchema, budgetLine } from './budgets';

const monthly = { frequency: 'monthly' as const, dueDay: 5, dueMonth: null, isActive: true };

describe('budget lines', () => {
  it('is ok under 80%, warning from 80% to the limit, over after it', () => {
    expect(budgetLine(79_00, 100_00)).toMatchObject({ percent: 79, status: 'ok' });
    expect(budgetLine(80_00, 100_00)).toMatchObject({ percent: 80, status: 'warning' });
    expect(budgetLine(100_00, 100_00)).toMatchObject({ percent: 100, status: 'warning' });
    expect(budgetLine(100_01, 100_00)).toMatchObject({ percent: 100, status: 'over' });
    expect(budgetLine(150_00, 100_00)).toMatchObject({ percent: 150, status: 'over' });
  });

  it('alerts only when a line is crossed, and only if that alert is on', () => {
    const on = { notify80: true, notifyExceed: true };
    expect(budgetCrossing(70_00, 85_00, 100_00, on)).toBe('warning');
    expect(budgetCrossing(85_00, 90_00, 100_00, on)).toBeNull(); // already warned
    expect(budgetCrossing(85_00, 120_00, 100_00, on)).toBe('over');
    expect(budgetCrossing(70_00, 120_00, 100_00, on)).toBe('over'); // jumped both: the higher one
    expect(budgetCrossing(120_00, 130_00, 100_00, on)).toBeNull();
    expect(budgetCrossing(70_00, 85_00, 100_00, { notify80: false, notifyExceed: true })).toBeNull();
    expect(budgetCrossing(70_00, 120_00, 100_00, { notify80: true, notifyExceed: false })).toBeNull();
  });

  it('refuses two limits for the same category', () => {
    const result = budgetInputSchema.safeParse({
      categoryLimits: [
        { categoryId: 'food', limitMinor: 100 },
        { categoryId: 'food', limitMinor: 200 },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe('next due date', () => {
  it('monthly: this month if the day has not passed, else next month', () => {
    expect(nextDueDate(monthly, '2027-01-03')).toBe('2027-01-05');
    expect(nextDueDate(monthly, '2027-01-05')).toBe('2027-01-05');
    expect(nextDueDate(monthly, '2027-01-06')).toBe('2027-02-05');
    expect(nextDueDate({ ...monthly, dueDay: 31 }, '2027-02-10')).toBe('2027-02-28');
  });

  it('yearly and quarterly follow their due month', () => {
    const school = { frequency: 'yearly' as const, dueDay: 15, dueMonth: 9, isActive: true };
    expect(nextDueDate(school, '2027-01-10')).toBe('2027-09-15');
    expect(nextDueDate(school, '2027-09-20')).toBe('2028-09-15');
    const quarterly = { frequency: 'quarterly' as const, dueDay: 1, dueMonth: 2, isActive: true };
    expect(nextDueDate(quarterly, '2027-01-10')).toBe('2027-02-01'); // Feb, May, Aug, Nov
    expect(nextDueDate(quarterly, '2027-02-02')).toBe('2027-05-01');
    expect(nextDueDate(quarterly, '2027-12-01')).toBe('2028-02-01');
  });

  it('unknown for non-monthly bills without a due month, and for switched-off bills', () => {
    expect(nextDueDate({ frequency: 'yearly', dueDay: 1, dueMonth: null, isActive: true }, '2027-01-10')).toBeNull();
    expect(nextDueDate({ ...monthly, isActive: false }, '2027-01-03')).toBeNull();
  });

  it('lists bills due in the next days, soonest first', () => {
    const bills = [
      { name: 'Netflix', ...monthly, dueDay: 12 },
      { name: 'Rent', ...monthly, dueDay: 1 },
      { name: 'Internet', ...monthly, dueDay: 10 },
    ];
    const list = upcomingBills(bills, '2027-01-10', 3);
    expect(list.map((x) => [x.bill.name, x.dueDate, x.inDays])).toEqual([
      ['Internet', '2027-01-10', 0],
      ['Netflix', '2027-01-12', 2],
    ]);
  });
});

import { dateInZone, monthRangeInZone, startOfDayInZone } from './dates';

describe('days in Egypt', () => {
  it('finds when a Cairo day starts, in winter and in summer time', () => {
    expect(startOfDayInZone('2026-12-01', 'Africa/Cairo').toISOString()).toBe('2026-11-30T22:00:00.000Z');
    expect(startOfDayInZone('2026-07-01', 'Africa/Cairo').toISOString()).toBe('2026-06-30T21:00:00.000Z');
    const { start, end } = monthRangeInZone('2026-12', 'Africa/Cairo');
    expect(dateInZone(start, 'Africa/Cairo')).toBe('2026-12-01');
    expect(dateInZone(new Date(end.getTime() - 1), 'Africa/Cairo')).toBe('2026-12-31');
    expect(dateInZone(end, 'Africa/Cairo')).toBe('2027-01-01');
  });
});
