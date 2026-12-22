import { describe, expect, it } from 'vitest';

import { DEFAULT_INVEST_PROFILE, type MarketOpportunity, marketScore, rankMarketChances, safeToInvest } from './invest';

const E = (n: number) => n * 100;
const opp = (o: Partial<MarketOpportunity> & { id: string }): MarketOpportunity => ({
  date: '2026-12-22',
  asset: { id: 'gold21', symbol: 'GOLD21_EGP', name: 'Gold 21K', class: 'gold', currency: 'EGP' },
  strategy: { key: 'dip', description: '' },
  signal: 'buy',
  horizonDays: 21,
  pUpBps: 7200,
  medianBps: 310,
  p10Bps: -240,
  p90Bps: 700,
  nMatches: 25,
  costBps: 150,
  netBps: 160,
  riskLevel: 2,
  track: { hitRateBps: 6100, signals: 40, avgNetBps: 120 },
  reasons: {},
  news: { up: 0, down: 0, count: 0, headlines: [] },
  expiresAt: '2026-12-25',
  ...o,
});

describe('safe to invest', () => {
  const base = { cashMinor: E(200_000), commitmentsMinor: E(12_000), reservedMinor: E(60_000), typicalMonthMinor: E(13_000) };

  it('is what is left after bills, savings and a week of spending, once the emergency fund is full', () => {
    const s = safeToInvest({ ...base, emergency: { targetMinor: E(40_000), savedMinor: E(40_000) } });
    expect(s).toMatchObject({ lock: null, bufferMinor: E(3000), safeMinor: E(125_000) });
  });

  it('is 0 without a full emergency fund', () => {
    expect(safeToInvest({ ...base, emergency: null })).toMatchObject({ lock: 'no_emergency_fund', safeMinor: 0 });
    expect(safeToInvest({ ...base, emergency: { targetMinor: E(40_000), savedMinor: E(10_000) } })).toMatchObject({
      lock: 'emergency_not_full',
      safeMinor: 0,
    });
    expect(safeToInvest({ ...base, cashMinor: E(1000), emergency: { targetMinor: 1, savedMinor: 1 } }).safeMinor).toBe(0);
  });
});

describe('ranking market chances', () => {
  const profile = { ...DEFAULT_INVEST_PROFILE, riskLevel: 'medium' as const };

  it('scores odds, gain per risk and track record', () => {
    // 40×0.72 + 30×(160/500)/2 + 20×0.61 + 5 = 28.8 + 4.8 + 12.2 + 5
    expect(marketScore(opp({ id: 'a' }))).toBe(51);
  });

  it('keeps the best chance per asset, sized from safe-to-invest and sized down for risk', () => {
    const list = rankMarketChances(
      [opp({ id: 'a' }), opp({ id: 'b', pUpBps: 8000 }), opp({ id: 'c', asset: { id: 'usd', symbol: 'USD_EGP', name: 'Dollar', class: 'fx', currency: 'EGP' }, riskLevel: 1 })],
      profile,
      E(125_000),
      '2026-12-22',
    );
    // The dollar ranks first: a smaller gain, but at a third of the risk.
    expect(list.map((c) => c.id)).toEqual(['c', 'b']);
    // 125,000 × 25% × 0.75 = 23,437.5 → 23,400
    expect(list[1]).toMatchObject({ chanceId: 'market:b', suggestedMinor: E(23_400) });
    expect(list[0]?.suggestedMinor).toBe(E(31_200));
  });

  it('drops chances outside the profile or expired', () => {
    expect(rankMarketChances([opp({ id: 'a' })], DEFAULT_INVEST_PROFILE, E(1000), '2026-12-22')).toEqual([]); // low risk only
    expect(rankMarketChances([opp({ id: 'a' })], { ...profile, allowedClasses: ['fx'] }, 0, '2026-12-22')).toEqual([]);
    expect(rankMarketChances([opp({ id: 'a' })], profile, 0, '2026-12-26')).toEqual([]);
  });
});
