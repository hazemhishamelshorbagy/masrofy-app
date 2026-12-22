import type { Bill } from '@masrofy/shared';

import { subscriptionSummary } from '../subscriptions';

const bill = (b: Partial<Bill>): Bill => ({
  id: b.name ?? 'x',
  name: 'x',
  templateId: null,
  provider: null,
  categoryId: 'subscriptions',
  amountMinor: 100,
  frequency: 'monthly',
  dueDay: 1,
  dueMonth: null,
  isPrepaid: false,
  isActive: true,
  ...b,
});

describe('subscriptions', () => {
  it('keeps renewals only and adds up monthly and yearly cost', () => {
    const s = subscriptionSummary(
      [
        bill({ name: 'Netflix', amountMinor: 24_000, dueDay: 12 }),
        bill({ name: 'Club', amountMinor: 600_000, frequency: 'yearly', dueDay: 15, dueMonth: 3 }),
        bill({ name: 'Rent', categoryId: 'housing', amountMinor: 800_000 }),
        bill({ name: 'Internet', categoryId: 'telecom', amountMinor: 50_000, isActive: false }),
      ],
      '2027-01-10',
    );
    expect(s.rows.map((r) => [r.bill.name, r.monthlyMinor, r.nextDate])).toEqual([
      ['Club', 50_000, '2027-03-15'],
      ['Netflix', 24_000, '2027-01-12'],
      ['Internet', 50_000, null],
    ]);
    expect(s.monthlyMinor).toBe(74_000);
    expect(s.yearlyMinor).toBe(888_000);
  });
});
