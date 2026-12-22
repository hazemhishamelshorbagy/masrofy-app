import { currentMonth, percentChange, shiftMonthKey, topCategories } from '../month';

describe('month helpers', () => {
  it('moves between months across years', () => {
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(shiftMonthKey('2027-01', -1)).toBe('2026-12');
    expect(shiftMonthKey('2027-03', -14)).toBe('2026-01');
    expect(currentMonth(new Date(2027, 0, 31))).toBe('2027-01');
  });

  it('compares with last month only when there is something to compare', () => {
    expect(percentChange(1200, 1000)).toBe(20);
    expect(percentChange(900, 1000)).toBe(-10);
    expect(percentChange(500, 0)).toBeNull();
  });

  it('folds small categories into "Other"', () => {
    const rows = [
      { categoryId: 'food', totalMinor: 500 },
      { categoryId: 'rent', totalMinor: 8000 },
      { categoryId: 'gifts', totalMinor: 50 },
      { categoryId: 'fun', totalMinor: 100 },
      { categoryId: 'refunded', totalMinor: -20 },
    ];
    expect(topCategories(rows, 3)).toEqual([
      { categoryId: 'rent', totalMinor: 8000 },
      { categoryId: 'food', totalMinor: 500 },
      { categoryId: null, totalMinor: 150 },
    ]);
    expect(topCategories(rows, 4)).toHaveLength(4);
  });
});
