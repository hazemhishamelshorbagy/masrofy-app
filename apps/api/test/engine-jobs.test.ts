import { addDays } from '@masrofy/shared';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { backtestAll, generateSignals, scoreOutcomes } from '../src/worker/engine-jobs';
import { loadSeries, parsePriceCsv, savePrices } from '../src/worker/prices';
import { prisma } from './helpers';
import { meanReverting } from './synthetic';

const today = '2026-12-22';

/** A synthetic series (test data) that ends with a 6% fall over the last month. */
function pricesEndingInDip(n: number) {
  const closes = meanReverting(n, 3);
  const last = closes[n - 22]!;
  for (let i = 0; i < 21; i++) closes[n - 21 + i] = last * (1 - 0.06 * ((i + 1) / 21));
  return closes.map((close, i) => ({ date: addDays(today, i - (n - 1)), close }));
}

async function resetEngine() {
  await prisma.newsItem.deleteMany();
  await prisma.opportunity.deleteMany();
  await prisma.backtestRun.deleteMany();
  await prisma.asset.deleteMany();
}
beforeEach(resetEngine);
afterAll(async () => {
  await resetEngine();
  await prisma.$disconnect();
});

describe('engine jobs', () => {
  it('reads a price CSV and refuses a bad line', () => {
    expect(parsePriceCsv('date,close\n2026-12-02,3810.5\n2026-12-01;3800\n')).toEqual([
      { date: '2026-12-01', close: 3800 },
      { date: '2026-12-02', close: 3810.5 },
    ]);
    expect(() => parsePriceCsv('2026-12-01,abc')).toThrow('Line 1');
    expect(() => parsePriceCsv('2026-12-01,1\n2026-12-01,2')).toThrow('twice');
  });

  it('backtests, switches on only survivors, signals on the latest price and scores it later', async () => {
    const asset = await prisma.asset.create({ data: { symbol: 'TEST_SYN', name: 'Synthetic test asset', class: 'gold', currency: 'EGP', costBps: 50 } });
    await savePrices(prisma, asset.id, pricesEndingInDip(2500), 'test');
    expect((await loadSeries(prisma, asset.id)).closes).toHaveLength(2500);

    const runs = await backtestAll(prisma);
    expect(runs.map((r) => r.strategy).sort()).toEqual(['analogues', 'dip', 'trend']);
    expect(runs.find((r) => r.strategy === 'dip')?.passed).toBe(true);

    expect(await generateSignals(prisma, today)).toBeGreaterThanOrEqual(1);
    const opp = await prisma.opportunity.findFirstOrThrow({ where: { strategyKey: 'dip' } });
    expect(opp).toMatchObject({ signal: expect.stringMatching(/buy/), horizonDays: 21, costBps: 50, riskLevel: 2, outcomeBps: null });
    expect(opp.date.toISOString().slice(0, 10)).toBe(today);
    expect(opp.expiresAt.toISOString().slice(0, 10)).toBe('2026-12-25');
    expect(opp.pUpBps).toBeGreaterThanOrEqual(5800);
    expect(opp.nMatches).toBeGreaterThanOrEqual(15);

    // Stale prices: no new chances a month later.
    expect(await generateSignals(prisma, '2027-01-30')).toBe(0);
    // A turned-off strategy gives nothing.
    await prisma.opportunity.deleteMany();
    await prisma.strategy.update({ where: { key: 'dip' }, data: { isEnabled: false } });
    await generateSignals(prisma, today);
    expect(await prisma.opportunity.count({ where: { strategyKey: 'dip' } })).toBe(0);
    await prisma.strategy.update({ where: { key: 'dip' }, data: { isEnabled: true } });
    // Mostly bad news (test headlines) holds every BUY back.
    await prisma.newsItem.createMany({
      data: Array.from({ length: 6 }, (_, i) => ({ assetSymbol: 'TEST_SYN', title: `Falls ${i}`, link: `https://news.example/${i}`, publishedAt: new Date(`${today}T08:00:00Z`), tone: -1 })),
    });
    expect(await generateSignals(prisma, today)).toBe(0);
    await prisma.newsItem.deleteMany();
    await generateSignals(prisma, today);
    expect((await prisma.opportunity.findFirstOrThrow({ where: { strategyKey: 'dip' } })).reasons).toMatchObject({ newsCount: 0 });

    // 21 more days of prices, +4%: the chance gets its real outcome.
    expect(await scoreOutcomes(prisma)).toBe(0);
    const start = (await loadSeries(prisma, asset.id)).closes.at(-1)!;
    await savePrices(prisma, asset.id, Array.from({ length: 21 }, (_, i) => ({ date: addDays(today, i + 1), close: start * (1 + (0.04 * (i + 1)) / 21) })), 'test');
    expect(await scoreOutcomes(prisma)).toBeGreaterThanOrEqual(1);
    expect((await prisma.opportunity.findFirstOrThrow({ where: { strategyKey: 'dip' } })).outcomeBps).toBe(400);
  });
});
