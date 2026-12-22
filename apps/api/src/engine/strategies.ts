import type { AssetClass } from '@masrofy/shared';

import { type Features, featureVector, WARMUP, WEEK } from './features';
import { forwardReturn, type Odds, oddsOf } from './odds';

export type SeriesContext = { closes: number[]; features: (Features | null)[]; horizon: number };
export type Evaluation = { odds: Odds; reasons: Record<string, number | string> };

/**
 * A strategy looks at one day and, if it has something to say, gives the odds: what happened
 * after similar past days. Only days whose outcome was already known at that time count (j + h ≤ t).
 */
export type Strategy = {
  key: string;
  version: number;
  description: string;
  appliesTo: (assetClass: AssetClass) => boolean;
  evaluate: (ctx: SeriesContext, t: number) => Evaluation | null;
};

const pct = (x: number) => Math.round(x * 1000) / 10;

/** Past days that matched, at least a week apart, so one long episode isn't counted 20 times. */
function spaced(indices: number[]): number[] {
  const out: number[] = [];
  for (const j of indices) if (out.length === 0 || j - out[out.length - 1]! >= WEEK) out.push(j);
  return out;
}

/** A rule on today's features; the odds come from every past day the rule also held. */
function ruleStrategy(def: Omit<Strategy, 'evaluate'> & { fires: (f: Features) => boolean; why: (f: Features) => Evaluation['reasons'] }): Strategy {
  return {
    ...def,
    evaluate(ctx, t) {
      const today = ctx.features[t];
      if (!today || !def.fires(today)) return null;
      const past: number[] = [];
      for (let j = WARMUP; j + ctx.horizon <= t; j++) {
        const f = ctx.features[j];
        if (f && def.fires(f)) past.push(j);
      }
      const matches = spaced(past);
      return { odds: oddsOf(matches.map((j) => forwardReturn(ctx.closes, j, ctx.horizon))), reasons: def.why(today) };
    },
  };
}

/** Price unusually below its recent range. */
export const dip = ruleStrategy({
  key: 'dip',
  version: 1,
  description: 'Price fell 3% or more in a month and is below its 50-day average',
  appliesTo: (c) => ['gold', 'silver', 'stock', 'crypto', 'fund'].includes(c),
  fires: (f) => f.ret21 <= -0.03 && f.vsMa50 < 0,
  why: (f) => ({ ret21Pct: pct(f.ret21), vsMa50Pct: pct(f.vsMa50) }),
});

/** Steady rise that historically continued; not when already overheated. */
export const trend = ruleStrategy({
  key: 'trend',
  version: 1,
  description: 'Rising for three months, above its 50-day average, which is above its 200-day average',
  appliesTo: (c) => ['gold', 'silver', 'stock', 'crypto', 'fx'].includes(c),
  fires: (f) => f.ma50AboveMa200 && f.vsMa50 > 0 && f.ret63 > 0.02 && f.rsi14 < 70,
  why: (f) => ({ ret63Pct: pct(f.ret63), rsi14: Math.round(f.rsi14) }),
});

const K = 30;

/** "The last 30 times the full picture looked like today…": nearest past days by their features. */
export const analogues: Strategy = {
  key: 'analogues',
  version: 1,
  description: 'The 30 past days whose picture (returns, averages, RSI, volatility) was closest to today',
  appliesTo: (c) => c !== 'certificate',
  evaluate(ctx, t) {
    const today = ctx.features[t];
    if (!today) return null;
    const candidates: number[] = [];
    for (let j = WARMUP; j + ctx.horizon <= t; j++) candidates.push(j);
    if (candidates.length < K * 3) return null;
    // Scale each feature by its spread up to today, so no single feature dominates.
    const vectors = candidates.map((j) => featureVector(ctx.features[j]!));
    const dims = vectors[0]!.length;
    const mean = Array.from({ length: dims }, (_, d) => vectors.reduce((s, v) => s + v[d]!, 0) / vectors.length);
    const sd = Array.from({ length: dims }, (_, d) =>
      Math.sqrt(vectors.reduce((s, v) => s + (v[d]! - mean[d]!) ** 2, 0) / vectors.length) || 1,
    );
    const now = featureVector(today);
    const ranked = candidates
      .map((j, n) => ({ j, d: vectors[n]!.reduce((s, x, k) => s + ((x - now[k]!) / sd[k]!) ** 2, 0) }))
      .sort((a, b) => a.d - b.d);
    const chosen: number[] = [];
    for (const { j } of ranked) {
      if (chosen.every((c) => Math.abs(c - j) >= WEEK)) chosen.push(j);
      if (chosen.length === K) break;
    }
    return {
      odds: oddsOf(chosen.map((j) => forwardReturn(ctx.closes, j, ctx.horizon))),
      reasons: { ret21Pct: pct(today.ret21), rsi14: Math.round(today.rsi14), vsMa50Pct: pct(today.vsMa50) },
    };
  },
};

export const STRATEGIES: Strategy[] = [dip, trend, analogues];
