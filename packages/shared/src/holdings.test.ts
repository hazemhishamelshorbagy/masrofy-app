import { describe, expect, it } from 'vitest';

import { addMonths, certificateStatus, holdingDto, realReturnBps, valueHolding } from './holdings';

const prices = {
  GOLD24_EGP: { close: 6000, date: '2026-12-22' },
  USD_EGP: { close: 50, date: '2026-12-22' },
  BTC_USDT: { close: 40_000, date: '2026-12-21' },
};
const base = { label: null, boughtOn: '2026-01-10' };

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
});
