import { describe, expect, it } from 'vitest';

import {
  debtsDueNow,
  goldPricePerGram,
  goldValue,
  hawlDates,
  nisabMinor,
  zakatAssetInputSchema,
  zakatEstimate,
} from './zakat';

const E = (egp: number) => egp * 100;

describe('gold and nisab', () => {
  it('derives other karats from the 21K price', () => {
    expect(goldPricePerGram(E(4200), 21)).toBe(E(4200));
    expect(goldPricePerGram(E(4200), 24)).toBe(E(4800));
    expect(goldPricePerGram(E(4200), 18)).toBe(E(3600));
    expect(goldValue(12_500, 21, E(4200))).toBe(E(52_500)); // 12.5 g
  });

  it('nisab is 85 g of the chosen karat', () => {
    expect(nisabMinor(E(4200), 21)).toBe(E(357_000));
    expect(nisabMinor(E(4200), 24)).toBe(E(408_000));
  });
});

describe('hawl (lunar year of 354 days)', () => {
  it('counts the days through the current zakat year', () => {
    expect(hawlDates('2026-06-01', '2026-12-22')).toEqual({
      periodStart: '2026-06-01',
      dueDate: '2027-05-21',
      daysHeld: 204,
      percent: 58,
    });
  });

  it('is due on the zakat day itself, then rolls to the next year', () => {
    expect(hawlDates('2026-01-01', '2026-12-21').dueDate).toBe('2026-12-21');
    expect(hawlDates('2026-01-01', '2026-12-21').percent).toBe(100);
    expect(hawlDates('2026-01-01', '2026-12-22')).toMatchObject({ periodStart: '2026-12-21', dueDate: '2027-12-10', daysHeld: 1 });
  });

  it('handles a start date in the future', () => {
    expect(hawlDates('2027-01-10', '2026-12-22')).toMatchObject({ dueDate: '2027-12-30', daysHeld: 0, percent: 0 });
  });
});

describe('zakat estimate', () => {
  const hawl = hawlDates('2026-06-01', '2026-12-22'); // due 2027-05-21
  const base = { accountsMinor: E(300_000), assetsMinor: E(100_000), debtsDueMinor: E(20_000), nisabMinor: E(357_000), paidMinor: 0, hawl, today: '2026-12-22' };

  it('is 2.5% of what is above debts due, when at least the nisab', () => {
    const e = zakatEstimate(base);
    expect(e.zakatableMinor).toBe(E(380_000));
    expect(e.aboveNisab).toBe(true);
    expect(e.dueMinor).toBe(E(9500));
    expect(e.leftMinor).toBe(E(9500));
    expect(e.monthlySetAsideMinor).toBe(Math.ceil(E(9500) / 5)); // Dec → May
  });

  it('is nothing below the nisab, and paid amounts lower what is left', () => {
    expect(zakatEstimate({ ...base, accountsMinor: E(200_000) }).dueMinor).toBe(0);
    expect(zakatEstimate({ ...base, paidMinor: E(12_000) }).leftMinor).toBe(0);
  });

  it('adds back zakat already paid, so paying from an account doesn’t shrink the amount due', () => {
    // Paid 4,000 from the accounts: they hold 4,000 less, the zakat stays the same.
    const e = zakatEstimate({ ...base, accountsMinor: E(296_000), paidMinor: E(4000) });
    expect(e.zakatableMinor).toBe(E(380_000));
    expect(e.dueMinor).toBe(E(9500));
    expect(e.leftMinor).toBe(E(5500));
  });

  it('says nothing about the nisab until the gold price is set', () => {
    const e = zakatEstimate({ ...base, nisabMinor: null });
    expect(e.aboveNisab).toBeNull();
    expect(e.dueMinor).toBe(0);
  });

  it('rounds up, never down', () => {
    expect(zakatEstimate({ ...base, assetsMinor: E(100_000) + 1 }).dueMinor).toBe(E(9500) + 1);
  });
});

describe('debts due now and asset input', () => {
  it('takes this month’s installment, or a card’s whole balance', () => {
    expect(
      debtsDueNow([
        { kind: 'loan', instalmentMinor: E(4000), remainingMinor: E(90_000) },
        { kind: 'bnpl', instalmentMinor: E(2500), remainingMinor: E(1000) },
        { kind: 'credit_card', instalmentMinor: E(1500), remainingMinor: E(12_000) },
      ]),
    ).toBe(E(17_000));
  });

  it('gold needs grams and karat; others need an amount', () => {
    expect(zakatAssetInputSchema.safeParse({ kind: 'gold', milligrams: 12_500, karat: 21 }).success).toBe(true);
    expect(zakatAssetInputSchema.safeParse({ kind: 'gold', milligrams: 12_500, karat: 22 }).success).toBe(false);
    expect(zakatAssetInputSchema.safeParse({ kind: 'certificates', label: 'NBE 3 years', currency: 'EGP', valueMinor: E(100_000) }).success).toBe(true);
    expect(zakatAssetInputSchema.safeParse({ kind: 'stocks', label: 'EGX', currency: 'EGP' }).success).toBe(false);
  });
});
