import { computeFeatures, WARMUP } from './features';
import { forwardReturn } from './odds';
import { classify } from './signal';
import type { Strategy } from './strategies';

export type BacktestStats = {
  from: number;
  to: number;
  signals: number;
  /** Share of trades that made money after costs (0–1). */
  hitRate: number;
  avgNet: number;
  /** Worst fall of the strategy's money from its peak (≤ 0). */
  maxDrawdown: number;
  /** Buying on every day of the period and holding as long: what the strategy has to beat. */
  baselineAvgNet: number;
};

function run(closes: number[], strategy: Strategy, ctx: Parameters<Strategy['evaluate']>[0], costBps: number, from: number, to: number): BacktestStats {
  const h = ctx.horizon;
  const cost = costBps / 10_000;
  const trades: number[] = [];
  let baseline = 0;
  let days = 0;
  let nextFree = from;
  for (let t = from; t < to && t + h < closes.length; t++) {
    const actual = forwardReturn(closes, t, h) - cost;
    baseline += actual;
    days++;
    // One position at a time: no overlapping trades.
    if (t < nextFree) continue;
    const e = strategy.evaluate(ctx, t);
    if (!e || !classify(e.odds, costBps)) continue;
    trades.push(actual);
    nextFree = t + h;
  }
  let equity = 1;
  let peak = 1;
  let maxDrawdown = 0;
  for (const r of trades) {
    equity *= 1 + r;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.min(maxDrawdown, equity / peak - 1);
  }
  return {
    from,
    to,
    signals: trades.length,
    hitRate: trades.length ? trades.filter((r) => r > 0).length / trades.length : 0,
    avgNet: trades.length ? trades.reduce((a, b) => a + b, 0) / trades.length : 0,
    maxDrawdown,
    baselineAvgNet: days ? baseline / days : 0,
  };
}

/**
 * Walk-forward: every signal uses only data known on its day. The first 60% of the history is the
 * "in" sample, the rest "out": the strategy is switched on only if it holds up out of sample.
 */
export function walkForward(closes: number[], strategy: Strategy, opts: { horizon: number; costBps: number; split?: number }) {
  const features = computeFeatures(closes);
  const ctx = { closes, features, horizon: opts.horizon };
  const split = WARMUP + Math.floor((closes.length - WARMUP) * (opts.split ?? 0.6));
  return {
    in: run(closes, strategy, ctx, opts.costBps, WARMUP, split),
    out: run(closes, strategy, ctx, opts.costBps, split, closes.length),
  };
}

export const SURVIVAL = { minSignals: 10, minHitRate: 0.55 };

/** Switched on only if, out of sample, it traded enough, won often enough and beat just buying. */
export function survives(out: BacktestStats): boolean {
  return out.signals >= SURVIVAL.minSignals && out.hitRate >= SURVIVAL.minHitRate && out.avgNet > 0 && out.avgNet > out.baselineAvgNet;
}
