/**
 * Investing: asset classes, the user's investment profile, "safe to invest", and the market
 * chances the engine finds. Information only: the app never trades or holds money.
 */
import { z } from 'zod';

export const ASSET_CLASSES = ['gold', 'silver', 'fx', 'certificate', 'fund', 'stock', 'crypto'] as const;
export type AssetClass = (typeof ASSET_CLASSES)[number];

/** 1 = calm (FX, money funds), 2 = moves (gold), 3 = moves a lot (stocks, crypto, silver). */
export type RiskLevel = 1 | 2 | 3;
export const CLASS_RISK: Record<AssetClass, RiskLevel> = {
  gold: 2,
  silver: 3,
  fx: 1,
  certificate: 1,
  fund: 1,
  stock: 3,
  crypto: 3,
};

export const RISK_PROFILES = ['low', 'medium', 'high'] as const;
export type RiskProfile = (typeof RISK_PROFILES)[number];
/** The highest asset risk each profile sees. */
export const PROFILE_MAX_RISK: Record<RiskProfile, RiskLevel> = { low: 1, medium: 2, high: 3 };

export const investProfileInputSchema = z.object({
  riskLevel: z.enum(RISK_PROFILES).default('low'),
  /** Most of "safe to invest" one chance may suggest, in whole percent. */
  maxPercent: z.number().int().min(5).max(100).default(25),
  allowedClasses: z.array(z.enum(ASSET_CLASSES)).max(ASSET_CLASSES.length).default(['gold', 'fx', 'certificate', 'fund']),
});
export type InvestProfileInput = z.input<typeof investProfileInputSchema>;
export type InvestProfile = z.output<typeof investProfileInputSchema>;
export const DEFAULT_INVEST_PROFILE: InvestProfile = investProfileInputSchema.parse({});

export type SignalLevel = 'strong_buy' | 'buy';

/** One market chance as the engine stored it (shared by every user). */
export type MarketOpportunity = {
  id: string;
  date: string;
  asset: { id: string; symbol: string; name: string; class: AssetClass; currency: string };
  strategy: { key: string; description: string };
  signal: SignalLevel;
  horizonDays: number;
  /** Returns in basis points: 310 = +3.1%. */
  pUpBps: number;
  medianBps: number;
  p10Bps: number;
  p90Bps: number;
  nMatches: number;
  costBps: number;
  netBps: number;
  riskLevel: RiskLevel;
  /** Out-of-sample backtest of this strategy on this asset. */
  track: { hitRateBps: number; signals: number; avgNetBps: number } | null;
  reasons: Record<string, number | string>;
  /** Headlines of the last few days about this market. */
  news: { up: number; down: number; count: number; headlines: NewsHeadline[] };
  expiresAt: string;
};

export type NewsHeadline = { title: string; source: string | null; link: string; publishedAt: string; tone: -1 | 0 | 1 };

// ─── Safe to invest (plan §11.9) ──────────────────────────────────────────────

export type SafeToInvestLock = 'no_emergency_fund' | 'emergency_not_full';

export type SafeToInvest = {
  /** Bank, cash and wallet balances. */
  cashMinor: number;
  /** This cycle's bills, installments and gam'eya. */
  commitmentsMinor: number;
  /** Already put aside in goals and yearly-cost funds (the emergency fund included). */
  reservedMinor: number;
  /** A week of usual spending, kept just in case. */
  bufferMinor: number;
  emergency: { targetMinor: number; savedMinor: number } | null;
  /** Market chances only use money left after all of the above, once the emergency fund is full. */
  lock: SafeToInvestLock | null;
  safeMinor: number;
};

export function safeToInvest(input: {
  cashMinor: number;
  commitmentsMinor: number;
  reservedMinor: number;
  typicalMonthMinor: number;
  emergency: { targetMinor: number; savedMinor: number } | null;
}): SafeToInvest {
  const bufferMinor = Math.round((input.typicalMonthMinor * 12) / 52);
  const lock: SafeToInvestLock | null = !input.emergency
    ? 'no_emergency_fund'
    : input.emergency.savedMinor < input.emergency.targetMinor
      ? 'emergency_not_full'
      : null;
  const left = input.cashMinor - input.commitmentsMinor - input.reservedMinor - bufferMinor;
  return {
    cashMinor: input.cashMinor,
    commitmentsMinor: input.commitmentsMinor,
    reservedMinor: input.reservedMinor,
    bufferMinor,
    emergency: input.emergency,
    lock,
    safeMinor: lock ? 0 : Math.max(0, left),
  };
}

// ─── Ranking market chances for one user (plan §11.4) ─────────────────────────

export type MarketChance = MarketOpportunity & {
  score: number;
  /** Suggested amount from "safe to invest" (base currency). 0 when nothing is spare. */
  suggestedMinor: number;
  /** Id used by "Not now". */
  chanceId: string;
};

/** Volatile assets get smaller suggestions. */
const SIZE_BY_RISK: Record<RiskLevel, number> = { 1: 1, 2: 0.75, 3: 0.5 };

/**
 * score = 40·odds + 30·(gain after costs ÷ risk) + 20·track record + 10·news (neutral until news lands).
 * Personal chances score 50–100, so a strong market chance sits among them, not above urgent ones.
 */
export function marketScore(o: MarketOpportunity): number {
  const gain = Math.min(1, Math.max(0, o.netBps / 500)) / o.riskLevel;
  const track = o.track ? o.track.hitRateBps / 10_000 : 0.5;
  return Math.round(40 * (o.pUpBps / 10_000) + 30 * gain + 20 * track + 10 * 0.5);
}

/** Filter by the user's profile, keep the best chance per asset, size it, rank it. */
export function rankMarketChances(opps: MarketOpportunity[], profile: InvestProfile, safeMinor: number, today: string): MarketChance[] {
  const maxRisk = PROFILE_MAX_RISK[profile.riskLevel];
  const best = new Map<string, MarketChance>();
  for (const o of opps) {
    if (o.expiresAt < today || !profile.allowedClasses.includes(o.asset.class) || o.riskLevel > maxRisk) continue;
    const step = 10_000; // round down to 100
    const suggested = Math.floor((safeMinor * (profile.maxPercent / 100) * SIZE_BY_RISK[o.riskLevel]) / step) * step;
    const c: MarketChance = { ...o, score: marketScore(o), suggestedMinor: suggested, chanceId: `market:${o.id}` };
    const current = best.get(o.asset.id);
    if (!current || c.score > current.score) best.set(o.asset.id, c);
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}

/** One row of the track record: how a strategy did on an asset. */
export type TrackRecordRow = {
  strategyKey: string;
  strategyDescription: string;
  asset: { symbol: string; name: string; class: AssetClass };
  enabled: boolean;
  backtest: {
    fromDate: string;
    splitDate: string;
    toDate: string;
    outSignals: number;
    outHitRateBps: number;
    outAvgNetBps: number;
    outBaselineBps: number;
    outMaxDrawdownBps: number;
  };
  /** Chances shown in the app whose month has passed. */
  live: { signals: number; hits: number; avgNetBps: number };
};

/** The latest saved price of a market, with its change since the day before. */
export type LatestPrice = {
  symbol: string;
  name: string;
  class: AssetClass;
  currency: string;
  close: number;
  date: string;
  /** Change from the previous saved day, null when there is only one day. */
  changeBps: number | null;
  source: string;
};

export type TodayPrices = {
  prices: LatestPrice[];
  /** 21K gold per gram in EGP piasters (from the 24K price), for the zakat nisab. */
  gold21: { priceMinor: number; date: string; source: string } | null;
};
