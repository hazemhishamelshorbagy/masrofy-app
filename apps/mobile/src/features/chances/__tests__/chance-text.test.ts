import type { Chance } from '@masrofy/shared';

import { i18n } from '@/i18n';

import { chanceHref } from '../chance-link';
import { chanceText } from '../chance-text';

const t = i18n.t.bind(i18n);
const ctx = { t, currency: 'EGP', categoryName: (id: string) => (id === 'eating_out' ? 'Eating out & delivery' : id) };
/** money() puts a no-break space after "EGP". */
const plain = (text: { title: string; body: string; action: string }) =>
  Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.replace(/\s/g, ' ')])) as typeof text;
const chance = (c: Partial<Chance>): Chance => ({
  id: 'x',
  kind: 'emergency_fund',
  amountMinor: 0,
  params: {},
  action: 'goals',
  refId: null,
  score: 0,
  ...c,
});

describe('chance text', () => {
  it('formats amounts, rates and category names', () => {
    const text = plain(chanceText(
      chance({
        kind: 'overspend',
        amountMinor: 179_000,
        params: { categoryId: 'eating_out', percent: 179, usualMinor: 100_000, spentMinor: 90_000, cutPerDayMinor: 8_355, over: 0 },
      }),
      ctx,
    ));
    expect(text.title).toBe('Eating out & delivery is going 179% faster than usual');
    expect(text.body).toContain('EGP 83.55 a day less');
    expect(text.body).toContain('EGP 1,000.00 a month');
  });

  it('uses plurals and variants', () => {
    const debt = plain(chanceText(
      chance({ kind: 'debt_extra', amountMinor: 709_400, params: { name: 'Bank loan', extraMinor: 100_000, months: 7, rateBps: 2400 } }),
      ctx,
    ));
    expect(debt.title).toBe('Pay EGP 1,000.00 more a month on Bank loan');
    expect(debt.body).toBe('It ends 7 months sooner and saves EGP 7,094.00 in interest (24% a year).');

    const idle = chanceText(chance({ kind: 'idle_cash', amountMinor: 4_500_000, params: { monthMinor: 1_000_000 } }), ctx);
    expect(idle.body).not.toContain('inflation');
    const surplus = chanceText(chance({ kind: 'budget_surplus', amountMinor: 120_000, params: { month: '2026-11', goal: 'Car' } }), ctx);
    expect(surplus.action).toBe('Add to Car');
    expect(chanceText(chance({ kind: 'zakat_due', params: { days: 0, dueDate: '2026-12-22', monthlyMinor: 0 } }), ctx).title).toBe(
      'Zakat is due today',
    );
  });

  it('opens the right screen', () => {
    expect(chanceHref(chance({ action: 'debt', refId: 'd1' }))).toEqual({ pathname: '/debts/[id]', params: { id: 'd1' } });
    expect(chanceHref(chance({ action: 'goal', refId: null }))).toBe('/goals');
    expect(chanceHref(chance({ action: 'new_emergency_goal', amountMinor: 1_800_000 }))).toMatchObject({
      params: { kind: 'goals', id: 'new', goalType: 'emergency', target: '1800000' },
    });
  });
});
