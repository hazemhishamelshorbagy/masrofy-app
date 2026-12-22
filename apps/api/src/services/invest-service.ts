import {
  addMonths,
  type AssetClass,
  type CertificateComparison,
  type CurrencyCode,
  dateInZone,
  DEFAULT_INVEST_PROFILE,
  type InvestProfile,
  type InvestProfileInput,
  type LatestPrice,
  investProfileInputSchema,
  type MarketOpportunity,
  type NewsHeadline,
  type PastReturn,
  realReturnBps,
  monthKey,
  type RiskLevel,
  type SafeToInvest,
  safeToInvest,
  shiftMonth,
  type SignalLevel,
  type TodayPrices,
  type TrackRecordRow,
  typicalMonthMinor,
} from '@masrofy/shared';

import type { PrismaClient } from '../lib/prisma';
import { CATALOG, GOLD21_OF_24 } from '../worker/sources/catalog';
import { latestHeadlines } from '../worker/sources/news';

/** What a certificate is compared with: local gold, the dollar, and world gold (in dollars). */
const COMPARE_WITH = ['GOLD24_EGP', 'USD_EGP', 'GOLD_WORLD_USD'];
import { APP_TIME_ZONE, type Clock } from '../lib/time';
import type { AnalyticsService } from './analytics-service';
import type { DashboardService } from './dashboard-service';
import type { SavingsService } from './savings-service';

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, '0');

/** The latest backtest per strategy/asset pair. */
async function latestRuns(prisma: PrismaClient) {
  const runs = await prisma.backtestRun.findMany({ orderBy: { createdAt: 'desc' }, include: { asset: true } });
  const latest = new Map<string, (typeof runs)[number]>();
  for (const r of runs) if (!latest.has(`${r.strategyKey}|${r.assetId}`)) latest.set(`${r.strategyKey}|${r.assetId}`, r);
  return latest;
}

/** Investment profile, "safe to invest", market chances from the worker, and the track record. */
export function createInvestService(deps: {
  prisma: PrismaClient;
  analytics: AnalyticsService;
  dashboard: DashboardService;
  savings: SavingsService;
  clock: Clock;
}) {
  const { prisma, analytics, dashboard, savings, clock } = deps;
  const today = () => dateInZone(clock(), APP_TIME_ZONE);

  async function profile(userId: string): Promise<{ profile: InvestProfile; isDefault: boolean }> {
    const row = await prisma.investProfile.findUnique({ where: { userId } });
    if (!row) return { profile: DEFAULT_INVEST_PROFILE, isDefault: true };
    return {
      profile: { riskLevel: row.riskLevel as InvestProfile['riskLevel'], maxPercent: row.maxPercent, allowedClasses: row.allowedClasses as AssetClass[] },
      isDefault: false,
    };
  }

  return {
    profile,

    async saveProfile(userId: string, input: InvestProfileInput) {
      const p = investProfileInputSchema.parse(input);
      await prisma.investProfile.upsert({ where: { userId }, create: { userId, ...p }, update: p });
      return p;
    },

    async safeToInvest(userId: string): Promise<SafeToInvest> {
      const now = today();
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      const [y, m] = monthKey(now).split('-').map(Number) as [number, number];
      const months = [1, 2, 3].map((n) => shiftMonth(y, m, -n)).map((p) => `${p.y}-${pad(p.m)}`);
      const [cash, dash, saved, spending] = await Promise.all([
        dashboard.spendableBalance(userId, user.baseCurrency as CurrencyCode),
        dashboard.get(userId),
        savings.overview(userId),
        Promise.all(months.map(async (month) => ({ month, totalMinor: (await analytics.monthSpending(userId, month)).totalMinor }))),
      ]);
      const c = dash.safeToSpend.commitments;
      const emergency = saved.goals.find((g) => g.goal.isActive && g.goal.type === 'emergency');
      return safeToInvest({
        cashMinor: cash,
        commitmentsMinor: c.billsMinor + c.debtsMinor + c.gameyasMinor,
        reservedMinor: saved.totalSavedMinor,
        typicalMonthMinor: typicalMonthMinor(
          now,
          spending.map((s) => ({ month: s.month, categoryId: 'all', amountMinor: s.totalMinor })),
        ),
        emergency: emergency ? { targetMinor: emergency.goal.targetMinor, savedMinor: emergency.progress.savedMinor } : null,
      });
    },

    /** Market chances still showing today, with each pair's out-of-sample record. */
    async marketOpportunities(): Promise<MarketOpportunity[]> {
      const now = today();
      const [opps, strategies, runs] = await Promise.all([
        prisma.opportunity.findMany({
          where: { expiresAt: { gte: new Date(`${now}T00:00:00Z`) }, asset: { isActive: true } },
          include: { asset: true },
          orderBy: { date: 'desc' },
        }),
        prisma.strategy.findMany(),
        latestRuns(prisma),
      ]);
      const description = new Map(strategies.map((s) => [s.key, s.description]));
      const headlines = new Map<string, NewsHeadline[]>();
      for (const symbol of new Set(opps.map((o) => o.asset.symbol))) {
        headlines.set(
          symbol,
          (await latestHeadlines(prisma, symbol, 3)).map((h) => ({
            title: h.title,
            source: h.source,
            link: h.link,
            publishedAt: h.publishedAt.toISOString(),
            tone: h.tone as NewsHeadline['tone'],
          })),
        );
      }
      return opps.map((o) => {
        const reasons = (o.reasons ?? {}) as MarketOpportunity['reasons'];
        const run = runs.get(`${o.strategyKey}|${o.assetId}`);
        return {
          id: o.id,
          date: dateOnly(o.date),
          asset: { id: o.asset.id, symbol: o.asset.symbol, name: o.asset.name, class: o.asset.class as AssetClass, currency: o.asset.currency },
          strategy: { key: o.strategyKey, description: description.get(o.strategyKey) ?? '' },
          signal: o.signal as SignalLevel,
          horizonDays: o.horizonDays,
          pUpBps: o.pUpBps,
          medianBps: o.medianBps,
          p10Bps: o.p10Bps,
          p90Bps: o.p90Bps,
          nMatches: o.nMatches,
          costBps: o.costBps,
          netBps: o.netBps,
          riskLevel: o.riskLevel as RiskLevel,
          track: run ? { hitRateBps: run.outHitRateBps, signals: run.outSignals, avgNetBps: run.outAvgNetBps } : null,
          reasons,
          news: {
            up: Number(reasons.newsUp ?? 0),
            down: Number(reasons.newsDown ?? 0),
            count: Number(reasons.newsCount ?? 0),
            headlines: headlines.get(o.asset.symbol) ?? [],
          },
          expiresAt: dateOnly(o.expiresAt),
        };
      });
    },

    /** Each followed market's latest price, in the catalog's order, and 21K gold for zakat. */
    async latestPrices(): Promise<TodayPrices> {
      const assets = await prisma.asset.findMany({
        where: { isActive: true },
        include: { prices: { orderBy: { date: 'desc' }, take: 2 } },
      });
      const order = (symbol: string) => {
        const i = CATALOG.findIndex((a) => a.symbol === symbol);
        return i < 0 ? CATALOG.length : i;
      };
      const prices: LatestPrice[] = assets
        .filter((a) => a.prices.length > 0)
        .sort((a, b) => order(a.symbol) - order(b.symbol) || a.symbol.localeCompare(b.symbol))
        .map((a) => {
          const [last, before] = a.prices.map((p) => Number(p.close));
          return {
            symbol: a.symbol,
            name: a.name,
            class: a.class as AssetClass,
            currency: a.currency,
            close: last!,
            date: dateOnly(a.prices[0]!.date),
            changeBps: before ? Math.round((last! / before - 1) * 10_000) : null,
            source: a.prices[0]!.source,
          };
        });
      const gold24 = prices.find((p) => p.symbol === 'GOLD24_EGP');
      return {
        prices,
        gold21: gold24 ? { priceMinor: Math.round(gold24.close * GOLD21_OF_24 * 100), date: gold24.date, source: gold24.source } : null,
      };
    },

    /**
     * A certificate's rate against inflation (the user's own figure) and against what gold and the
     * dollar did over the same length of time, ending today. The past isn't a forecast.
     */
    async compareCertificate(userId: string, rateBps: number, termMonths: number): Promise<CertificateComparison> {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { inflationRateBps: true } });
      const inflationBps = user.inflationRateBps ?? null;
      const past: PastReturn[] = [];
      for (const symbol of COMPARE_WITH) {
        const asset = await prisma.asset.findUnique({ where: { symbol } });
        if (!asset) continue;
        const [first, last] = await Promise.all([
          prisma.assetPrice.findFirst({ where: { assetId: asset.id }, orderBy: { date: 'asc' } }),
          prisma.assetPrice.findFirst({ where: { assetId: asset.id }, orderBy: { date: 'desc' } }),
        ]);
        if (!first || !last) continue;
        const fromTarget = addMonths(dateOnly(last.date), -termMonths);
        const then =
          dateOnly(first.date) <= fromTarget
            ? await prisma.assetPrice.findFirst({ where: { assetId: asset.id, date: { lte: new Date(`${fromTarget}T00:00:00Z`) } }, orderBy: { date: 'desc' } })
            : null;
        past.push({
          symbol,
          name: asset.name,
          returnBps: then ? Math.round((Number(last.close) / Number(then.close) - 1) * 10_000) : null,
          fromDate: then ? dateOnly(then.date) : null,
          historySince: dateOnly(first.date),
        });
      }
      // A yearly rate held for the term, with simple interest.
      const yearly = inflationBps === null ? null : realReturnBps(rateBps, inflationBps);
      return { rateBps, termMonths, termReturnBps: Math.round((rateBps * termMonths) / 12), inflationBps, realYearlyBps: yearly, past };
    },

    /** How every strategy did on every asset: in the backtest (out of sample) and live. */
    async trackRecord(): Promise<TrackRecordRow[]> {
      const [runs, strategies, scored] = await Promise.all([
        latestRuns(prisma),
        prisma.strategy.findMany(),
        prisma.opportunity.findMany({ where: { outcomeBps: { not: null } } }),
      ]);
      const strategy = new Map(strategies.map((s) => [s.key, s]));
      return [...runs.values()]
        .map((r) => {
          const live = scored.filter((o) => o.strategyKey === r.strategyKey && o.assetId === r.assetId);
          const nets = live.map((o) => o.outcomeBps! - o.costBps);
          return {
            strategyKey: r.strategyKey,
            strategyDescription: strategy.get(r.strategyKey)?.description ?? '',
            asset: { symbol: r.asset.symbol, name: r.asset.name, class: r.asset.class as AssetClass },
            enabled: r.passed && (strategy.get(r.strategyKey)?.isEnabled ?? false),
            backtest: {
              fromDate: dateOnly(r.fromDate),
              splitDate: dateOnly(r.splitDate),
              toDate: dateOnly(r.toDate),
              outSignals: r.outSignals,
              outHitRateBps: r.outHitRateBps,
              outAvgNetBps: r.outAvgNetBps,
              outBaselineBps: r.outBaselineBps,
              outMaxDrawdownBps: r.outMaxDrawdownBps,
            },
            live: { signals: nets.length, hits: nets.filter((n) => n > 0).length, avgNetBps: nets.length ? Math.round(nets.reduce((a, b) => a + b, 0) / nets.length) : 0 },
          };
        })
        .sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.asset.symbol.localeCompare(b.asset.symbol));
    },
  };
}

export type InvestService = ReturnType<typeof createInvestService>;
