import { describe, expect, it } from 'vitest';

import { addMonths, certificateStatus, holdingDto, holdingInputSchema, realReturnBps, valueHolding } from './holdings';

const prices = {
  GOLD24_EGP: { close: 6000, date: '2026-12-22' },
  USD_EGP: { close: 50, date: '2026-12-22' },
  BTC_USDT: { close: 40_000, date: '2026-12-21' },
};
const base = { label: null, boughtOn: '2026-01-10', paidFromAccountId: null };

describe('holdings', () => {
  it('adds months keeping the day', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
  });

  it('values gold by karat, dollars and crypto at the latest prices', () => {
    // 10 g of 21K at 6,000 for 24K = 10 × 5,250
    expect(valueHolding({ ...base, kind: 'gold', milligrams: 10_000, karat: 21, costMinor: 0 }, prices, '2026-12-22')).toEqual({ valueMinor: 5_250_000, priceDate: '2026-12-22' });
    expect(valueHolding({ ...base, kind: 'fx', assetSymbol: 'USD_EGP', quantity: 100, costMinor: 0 }, prices, '2026-12-22').valueMinor).toBe(500_000);
    // 0.01 BTC × 40,000 $ × 50 = 20,000 EGP; the older of the two prices' dates.
    expect(valueHolding({ ...base, kind: 'crypto', assetSymbol: 'BTC_USDT', quantity: 0.01, costMinor: 0 }, prices, '2026-12-22')).toEqual({ valueMinor: 2_000_000, priceDate: '2026-12-21' });
    expect(valueHolding({ ...base, kind: 'crypto', assetSymbol: 'ETH_USDT', quantity: 1, costMinor: 0 }, prices, '2026-12-22').valueMinor).toBeNull();
  });

  it('pays monthly certificate interest on its dates', () => {
    const c = { costMinor: 10_000_000, rateBps: 2400, termMonths: 12, payout: 'monthly' as const, boughtOn: '2026-01-10' };
    // 100,000 EGP at 24% = 2,000 EGP a month; 11 payments by 22 Dec (10 Feb … 10 Dec).
    expect(certificateStatus(c, '2026-12-22')).toEqual({
      maturesOn: '2027-01-10',
      matured: false,
      earnedMinor: 2_200_000,
      nextPayout: { date: '2027-01-10', amountMinor: 200_000 },
      valueMinor: 10_000_000,
    });
    const dto = holdingDto('h1', { ...base, kind: 'certificate', label: 'Bank', ...c }, prices, '2026-12-22');
    expect(dto.gainMinor).toBe(2_200_000);
    expect(certificateStatus(c, '2027-01-10')).toMatchObject({ matured: true, earnedMinor: 2_400_000, nextPayout: null, valueMinor: 0 });
  });

  it('builds up interest paid at maturity day by day', () => {
    const c = { costMinor: 10_000_000, rateBps: 2000, termMonths: 12, payout: 'maturity' as const, boughtOn: '2026-01-01' };
    const s = certificateStatus(c, '2026-07-02'); // 182 of 365 days
    expect(s.nextPayout).toEqual({ date: '2027-01-01', amountMinor: 2_000_000 });
    expect(s.earnedMinor).toBe(997_260);
    expect(s.valueMinor).toBe(10_997_260);
  });

  it('gives the gain over the cost, and the real return after inflation', () => {
    const dto = holdingDto('g', { ...base, kind: 'gold', milligrams: 10_000, karat: 24, costMinor: 5_000_000 }, prices, '2026-12-22');
    expect(dto.gainMinor).toBe(1_000_000);
    expect(holdingDto('g', { ...base, kind: 'gold', milligrams: 1000, karat: 24, costMinor: 1 }, {}, '2026-12-22').gainMinor).toBeNull();
    expect(realReturnBps(2200, 1350)).toBe(749);
  });

  it('values a fund at the unit price the user typed', () => {
    const fund = { ...base, kind: 'fund' as const, label: 'Money market fund', quantity: 120.5, unitPriceMinor: 15_234, priceOn: '2026-12-20', costMinor: 1_700_000 };
    // 120.5 units × 152.34 EGP = 18,356.97 EGP
    expect(valueHolding(fund, prices, '2026-12-22')).toEqual({ valueMinor: 1_835_697, priceDate: '2026-12-20' });
    expect(holdingDto('f', fund, prices, '2026-12-22').gainMinor).toBe(135_697);
    expect(holdingInputSchema.safeParse({ ...fund, label: '' }).success).toBe(false);
  });

  it('counts a sale: worth 0, gain = what came back − cost (+ interest received)', () => {
    const gold = { ...base, kind: 'gold' as const, milligrams: 10_000, karat: 21 as const, costMinor: 5_000_000 };
    const sold = holdingDto('g', gold, prices, '2026-12-22', { soldOn: '2026-12-01', amountMinor: 5_400_000, toAccountId: null });
    expect(sold).toMatchObject({ valueMinor: 0, gainMinor: 400_000, priceDate: '2026-12-01', certificate: null });
    // A monthly certificate broken after 3 payments, the bank returning 99,000 of 100,000.
    const cert = { ...base, kind: 'certificate' as const, label: 'Bank', costMinor: 10_000_000, rateBps: 2400, termMonths: 36, payout: 'monthly' as const };
    const broken = holdingDto('c', cert, prices, '2026-12-22', { soldOn: '2026-04-15', amountMinor: 9_900_000, toAccountId: null });
    expect(broken.gainMinor).toBe(3 * 200_000 - 100_000);
  });

  it('values silver by purity and EGX shares at the latest close', () => {
    const book = { SILVER999_EGP: { close: 71.11, date: '2026-12-22' }, EGX_COMI: { close: 126.49, date: '2026-12-21' } };
    // 100 g of sterling (925) silver = 100 × 71.11 × 0.925 = 6,577.68 EGP; 999 counts as pure.
    expect(valueHolding({ ...base, kind: 'silver', milligrams: 100_000, fineness: 925, costMinor: 0 }, book, '2026-12-22').valueMinor).toBe(657_768);
    expect(valueHolding({ ...base, kind: 'silver', milligrams: 100_000, fineness: 999, costMinor: 0 }, book, '2026-12-22').valueMinor).toBe(711_100);
    // 200 CIB shares × 126.49
    expect(valueHolding({ ...base, kind: 'stock', assetSymbol: 'EGX_COMI', quantity: 200, costMinor: 0 }, book, '2026-12-22')).toEqual({ valueMinor: 2_529_800, priceDate: '2026-12-21' });
    expect(holdingInputSchema.safeParse({ ...base, kind: 'stock', assetSymbol: 'EGX_COMI', quantity: 1.5, costMinor: 0 }).success).toBe(false);
    expect(holdingInputSchema.safeParse({ ...base, kind: 'stock', assetSymbol: 'EGX_NOPE', quantity: 1, costMinor: 0 }).success).toBe(false);
  });
});
