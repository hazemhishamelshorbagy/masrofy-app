import type { Dashboard } from '@masrofy/shared';

import { sharePercent } from '../category-tiles';
import { lastDays } from '../daily-bars';
import { cycleSpentPercent } from '../safe-to-spend-card';

const safe = (allowanceMinor: number, before: number, today: number) =>
  ({ allowanceMinor, spentBeforeTodayMinor: before, spentTodayMinor: today }) as Dashboard['safeToSpend'];

describe('cycleSpentPercent', () => {
  it('is the share of the cycle money already spent', () => {
    expect(cycleSpentPercent(safe(10_000, 6_000, 800))).toBe(68);
  });
  it('stays between 0 and 100', () => {
    expect(cycleSpentPercent(safe(10_000, 12_000, 0))).toBe(100);
    expect(cycleSpentPercent(safe(10_000, -500, 0))).toBe(0);
  });
  it('is null when there is no plan money', () => {
    expect(cycleSpentPercent(safe(0, 100, 0))).toBeNull();
  });
});

describe('lastDays', () => {
  it('gives 14 days ending today, filling gaps with 0 and crossing into last month', () => {
    const days = lastDays(
      [
        { date: '2026-11-25', totalMinor: 500 },
        { date: '2026-12-05', totalMinor: 1200 },
        { date: '2026-12-06', totalMinor: -300 },
      ],
      new Date(2026, 11, 6),
    );
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({ date: '2026-11-23', totalMinor: 0 });
    expect(days[2]).toEqual({ date: '2026-11-25', totalMinor: 500 });
    expect(days[12]).toEqual({ date: '2026-12-05', totalMinor: 1200 });
    // A day with more refunds than spending shows as nothing spent.
    expect(days[13]).toEqual({ date: '2026-12-06', totalMinor: 0 });
  });
});

describe('sharePercent', () => {
  it('rounds to whole percent and is 0 when nothing was spent', () => {
    expect(sharePercent(2240, 5335)).toBe(42);
    expect(sharePercent(10, 0)).toBe(0);
  });
});
