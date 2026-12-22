import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers, signUp } from './helpers';

/** The fixed "now": 22 Dec 2026, 2 pm in Cairo. */
const now = new Date('2026-12-22T14:00:00+02:00');
const app = buildApp(null, () => now);
const E = (egp: number) => egp * 100;
let auth: Record<string, string>;

async function call(method: 'get' | 'post' | 'put' | 'delete', path: string, body?: object, expected = 200) {
  const res = await request(app)[method](path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}

/** One stored market chance on a test asset (as the worker would have saved it). */
async function seedOpportunity() {
  const asset = await prisma.asset.create({ data: { symbol: 'TEST_GOLD', name: 'Test gold (synthetic)', class: 'gold', currency: 'EGP' } });
  await prisma.strategy.upsert({ where: { key: 'dip' }, create: { key: 'dip', version: 1, description: 'Dip' }, update: { isEnabled: true } });
  const day = (d: string) => new Date(`${d}T00:00:00Z`);
  await prisma.backtestRun.create({
    data: {
      strategyKey: 'dip', strategyVersion: 1, assetId: asset.id, horizonDays: 21, costBps: 150,
      fromDate: day('2016-01-01'), splitDate: day('2022-01-01'), toDate: day('2026-12-22'),
      inSignals: 40, inHitRateBps: 6500, inAvgNetBps: 180, outSignals: 25, outHitRateBps: 6400,
      outAvgNetBps: 150, outBaselineBps: 60, outMaxDrawdownBps: -800, passed: true,
    },
  });
  const opp = await prisma.opportunity.create({
    data: {
      assetId: asset.id, strategyKey: 'dip', date: day('2026-12-22'), signal: 'buy', horizonDays: 21,
      pUpBps: 7200, medianBps: 310, p10Bps: -240, p90Bps: 700, nMatches: 25, costBps: 150, netBps: 160,
      riskLevel: 2, reasons: { ret21Pct: -4.2 }, expiresAt: day('2026-12-25'),
    },
  });
  // An older one, already scored: it went up 2.5% (1% after costs).
  await prisma.opportunity.create({
    data: {
      assetId: asset.id, strategyKey: 'dip', date: day('2026-10-01'), signal: 'buy', horizonDays: 21,
      pUpBps: 7000, medianBps: 300, p10Bps: -200, p90Bps: 600, nMatches: 22, costBps: 150, netBps: 150,
      riskLevel: 2, reasons: {}, expiresAt: day('2026-10-04'), outcomeBps: 250,
    },
  });
  return opp;
}

beforeEach(async () => {
  await prisma.opportunity.deleteMany();
  await prisma.backtestRun.deleteMany();
  await prisma.asset.deleteMany();
  await resetUsers();
  auth = await signUp(app);
  await call('post', '/accounts', { name: 'Bank', type: 'bank', currency: 'EGP', openingBalanceMinor: E(200_000) }, 201);
});
afterAll(async () => {
  await prisma.opportunity.deleteMany();
  await prisma.backtestRun.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.$disconnect();
});

describe('investing', () => {
  it('keeps an investment profile, with careful defaults', async () => {
    expect(await call('get', '/invest/profile')).toEqual({
      profile: { riskLevel: 'low', maxPercent: 25, allowedClasses: ['gold', 'fx', 'certificate', 'fund'] },
      isDefault: true,
    });
    await call('put', '/invest/profile', { riskLevel: 'medium', maxPercent: 10, allowedClasses: ['gold'] });
    expect((await call('get', '/invest/profile')).profile).toEqual({ riskLevel: 'medium', maxPercent: 10, allowedClasses: ['gold'] });
    await call('put', '/invest/profile', { riskLevel: 'yolo' }, 400);
    await call('put', '/invest/profile', { maxPercent: 300 }, 400);
  });

  it('counts safe-to-invest only once the emergency fund is full', async () => {
    expect((await call('get', '/invest/safe-to-invest')).safeToInvest).toMatchObject({ lock: 'no_emergency_fund', safeMinor: 0, cashMinor: E(200_000) });
    const goal = (await call('post', '/goals', { type: 'emergency', name: 'Emergency', targetMinor: E(50_000) }, 201)).item;
    await call('post', `/goals/${goal.id}/contributions`, { amountMinor: E(20_000) }, 201);
    expect((await call('get', '/invest/safe-to-invest')).safeToInvest.lock).toBe('emergency_not_full');
    await call('post', `/goals/${goal.id}/contributions`, { amountMinor: E(30_000) }, 201);
    // 200,000 − 50,000 reserved; no bills and no spending history yet.
    expect((await call('get', '/invest/safe-to-invest')).safeToInvest).toMatchObject({ lock: null, reservedMinor: E(50_000), safeMinor: E(150_000) });
  });

  it('adds market chances to the feed for the right profile, sized, with “Not now” and a track record', async () => {
    const opp = await seedOpportunity();
    let c = (await call('get', '/chances')).chances;
    expect(c).toMatchObject({ market: [], marketLock: 'no_emergency_fund', safeToInvestMinor: 0 });

    const goal = (await call('post', '/goals', { type: 'emergency', name: 'Emergency', targetMinor: E(50_000) }, 201)).item;
    await call('post', `/goals/${goal.id}/contributions`, { amountMinor: E(50_000) }, 201);
    // The default profile is low risk: gold (risk 2) is not shown.
    c = (await call('get', '/chances')).chances;
    expect(c).toMatchObject({ market: [], marketLock: null, safeToInvestMinor: E(150_000) });

    await call('put', '/invest/profile', { riskLevel: 'medium' });
    c = (await call('get', '/chances')).chances;
    expect(c.market).toHaveLength(1);
    // 150,000 × 25% × 0.75 (gold is sized down) = 28,125 → 28,100
    expect(c.market[0]).toMatchObject({
      id: opp.id,
      chanceId: `market:${opp.id}`,
      asset: { symbol: 'TEST_GOLD', class: 'gold' },
      pUpBps: 7200,
      suggestedMinor: E(28_100),
      track: { hitRateBps: 6400, signals: 25 },
    });
    expect((await call('get', '/chances?type=personal')).chances.market).toEqual([]);
    expect((await call('get', '/chances?type=gold')).chances.market).toHaveLength(1);
    expect((await call('get', '/chances?type=crypto')).chances.market).toEqual([]);
    await call('get', '/chances?type=lottery', undefined, 400);

    await call('post', `/chances/market:${opp.id}/dismiss`, undefined, 204);
    c = (await call('get', '/chances')).chances;
    expect(c).toMatchObject({ market: [], hiddenCount: 1 });

    const [row] = (await call('get', '/invest/track-record')).trackRecord;
    expect(row).toMatchObject({
      strategyKey: 'dip',
      asset: { symbol: 'TEST_GOLD' },
      enabled: true,
      backtest: { outSignals: 25, outHitRateBps: 6400, outBaselineBps: 60 },
      live: { signals: 1, hits: 1, avgNetBps: 100 },
    });
  });
});
