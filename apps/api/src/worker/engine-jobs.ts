import { addDays, type AssetClass, diffDays } from '@masrofy/shared';

import { ASSET_PLUGINS, costOf } from '../engine/assets';
import { survives, walkForward } from '../engine/backtest';
import { computeFeatures } from '../engine/features';
import { classify } from '../engine/signal';
import { STRATEGIES } from '../engine/strategies';
import type { PrismaClient } from '../lib/prisma';
import { loadSeries } from './prices';
import { newsTone } from './sources/news';

/** About a month of trading days. */
export const HORIZON = 21;
/** A market chance stays up for 3 days unless a newer one replaces it. */
const SHOW_DAYS = 3;
/** Don't signal on prices older than a week. */
const STALE_DAYS = 7;

const bps = (x: number) => Math.round(x * 10_000);
const day = (d: string) => new Date(`${d}T00:00:00Z`);

/** Make the strategies table match the code (keeps the admin's on/off switch). */
export async function syncStrategies(prisma: PrismaClient) {
  for (const s of STRATEGIES) {
    await prisma.strategy.upsert({
      where: { key: s.key },
      create: { key: s.key, version: s.version, description: s.description },
      update: { version: s.version, description: s.description },
    });
  }
}

const pricedAssets = (prisma: PrismaClient, symbol?: string) =>
  prisma.asset.findMany({ where: { isActive: true, ...(symbol && { symbol }) } }).then((list) => list.filter((a) => ASSET_PLUGINS[a.class as AssetClass].priced));

/** Backtest every strategy on every asset (or one asset) and store the runs. */
export async function backtestAll(prisma: PrismaClient, opts: { symbol?: string; log?: (line: string) => void } = {}) {
  await syncStrategies(prisma);
  const results: { symbol: string; strategy: string; passed: boolean }[] = [];
  for (const asset of await pricedAssets(prisma, opts.symbol)) {
    const { dates, closes } = await loadSeries(prisma, asset.id);
    const cls = asset.class as AssetClass;
    const cost = costOf({ class: cls, costBps: asset.costBps });
    for (const s of STRATEGIES.filter((x) => x.appliesTo(cls))) {
      if (closes.length < 400) {
        opts.log?.(`${asset.symbol} ${s.key}: only ${closes.length} prices, need 400+`);
        continue;
      }
      const r = walkForward(closes, s, { horizon: HORIZON, costBps: cost });
      const passed = survives(r.out);
      await prisma.backtestRun.create({
        data: {
          strategyKey: s.key,
          strategyVersion: s.version,
          assetId: asset.id,
          horizonDays: HORIZON,
          costBps: cost,
          fromDate: day(dates[r.in.from]!),
          splitDate: day(dates[r.out.from]!),
          toDate: day(dates[dates.length - 1]!),
          inSignals: r.in.signals,
          inHitRateBps: bps(r.in.hitRate),
          inAvgNetBps: bps(r.in.avgNet),
          outSignals: r.out.signals,
          outHitRateBps: bps(r.out.hitRate),
          outAvgNetBps: bps(r.out.avgNet),
          outBaselineBps: bps(r.out.baselineAvgNet),
          outMaxDrawdownBps: bps(r.out.maxDrawdown),
          passed,
        },
      });
      results.push({ symbol: asset.symbol, strategy: s.key, passed });
      opts.log?.(
        `${asset.symbol} ${s.key}: out of sample ${r.out.signals} signals, hit ${(r.out.hitRate * 100).toFixed(0)}%, ` +
          `avg net ${(r.out.avgNet * 100).toFixed(2)}% vs just buying ${(r.out.baselineAvgNet * 100).toFixed(2)}% → ${passed ? 'ON' : 'off'}`,
      );
    }
  }
  return results;
}

/** Strategy/asset pairs whose latest backtest passed and whose strategy is switched on. */
async function enabledPairs(prisma: PrismaClient) {
  const [runs, strategies] = await Promise.all([
    prisma.backtestRun.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.strategy.findMany({ where: { isEnabled: true } }),
  ]);
  const on = new Set(strategies.map((s) => s.key));
  const latest = new Map<string, (typeof runs)[number]>();
  for (const r of runs) if (!latest.has(`${r.strategyKey}|${r.assetId}`)) latest.set(`${r.strategyKey}|${r.assetId}`, r);
  return [...latest.values()].filter((r) => r.passed && on.has(r.strategyKey));
}

/** Today's market chances: evaluate each switched-on pair on the latest price. */
export async function generateSignals(prisma: PrismaClient, today: string) {
  const pairs = await enabledPairs(prisma);
  let created = 0;
  for (const assetId of new Set(pairs.map((p) => p.assetId))) {
    const asset = await prisma.asset.findUniqueOrThrow({ where: { id: assetId } });
    if (!asset.isActive) continue;
    const { dates, closes } = await loadSeries(prisma, asset.id);
    const last = dates.length - 1;
    if (last < 0 || diffDays(today, dates[last]!) > STALE_DAYS) continue;
    const features = computeFeatures(closes);
    const cls = asset.class as AssetClass;
    const cost = costOf({ class: cls, costBps: asset.costBps });
    // Headlines of the last 3 days: needed for STRONG, and bad news holds a BUY back.
    const news = await newsTone(prisma, asset.symbol, today);
    for (const pair of pairs.filter((p) => p.assetId === assetId)) {
      const strategy = STRATEGIES.find((s) => s.key === pair.strategyKey);
      if (!strategy) continue;
      const e = strategy.evaluate({ closes, features, horizon: HORIZON }, last);
      const signal = e && classify(e.odds, cost, news.score);
      if (!e || !signal) continue;
      const data = {
        signal: signal.level,
        horizonDays: HORIZON,
        pUpBps: bps(e.odds.pUp),
        medianBps: bps(e.odds.median),
        p10Bps: bps(e.odds.p10),
        p90Bps: bps(e.odds.p90),
        nMatches: e.odds.n,
        costBps: cost,
        netBps: bps(signal.net),
        riskLevel: ASSET_PLUGINS[cls].risk,
        reasons: { ...e.reasons, newsUp: news.up, newsDown: news.down, newsCount: news.count },
        expiresAt: day(addDays(dates[last]!, SHOW_DAYS)),
      };
      await prisma.opportunity.upsert({
        where: { assetId_strategyKey_date: { assetId, strategyKey: strategy.key, date: day(dates[last]!) } },
        create: { assetId, strategyKey: strategy.key, date: day(dates[last]!), ...data },
        update: data,
      });
      created++;
    }
  }
  return created;
}

/** The live track record: once a chance's horizon has passed, store what the price really did. */
export async function scoreOutcomes(prisma: PrismaClient) {
  const open = await prisma.opportunity.findMany({ where: { outcomeBps: null } });
  let scored = 0;
  for (const o of open) {
    const prices = await prisma.assetPrice.findMany({
      where: { assetId: o.assetId, date: { gte: o.date } },
      orderBy: { date: 'asc' },
      take: o.horizonDays + 1,
    });
    if (prices.length < o.horizonDays + 1) continue;
    const start = Number(prices[0]!.close);
    const end = Number(prices[o.horizonDays]!.close);
    await prisma.opportunity.update({ where: { id: o.id }, data: { outcomeBps: bps(end / start - 1) } });
    scored++;
  }
  return scored;
}
