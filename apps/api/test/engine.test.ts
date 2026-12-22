import { describe, expect, it } from 'vitest';

import { costOf } from '../src/engine/assets';
import { survives, walkForward } from '../src/engine/backtest';
import { computeFeatures, WARMUP } from '../src/engine/features';
import { oddsOf } from '../src/engine/odds';
import { classify } from '../src/engine/signal';
import { analogues, dip, trend } from '../src/engine/strategies';
import { meanReverting, walk } from './synthetic';

describe('engine', () => {
  it('computes features from the past only', () => {
    const up = Array.from({ length: 300 }, (_, i) => 100 + i);
    const f = computeFeatures(up);
    expect(f[WARMUP - 1]).toBeNull();
    const last = f[299]!;
    expect(last.ret21).toBeCloseTo(399 / 378 - 1, 6);
    expect(last.rsi14).toBe(100);
    expect(last.vsMa50).toBeGreaterThan(0);
    expect(last.ma50AboveMa200).toBe(true);
    expect(last.fromHigh252).toBe(0);
    expect(() => computeFeatures([1, 0, 2])).toThrow();
  });

  it('never looks ahead: the odds on a day are the same with or without the days after it', () => {
    const closes = walk(900, 7);
    const t = 700;
    for (const s of [dip, trend, analogues]) {
      const full = s.evaluate({ closes, features: computeFeatures(closes), horizon: 21 }, t);
      const cut = closes.slice(0, t + 1);
      const past = s.evaluate({ closes: cut, features: computeFeatures(cut), horizon: 21 }, t);
      expect(past).toEqual(full);
    }
  });

  it('summarises outcomes as odds', () => {
    expect(oddsOf([-0.02, 0.01, 0.03, 0.05, -0.01])).toEqual({ n: 5, pUp: 0.6, median: 0.01, p10: -0.016, p90: 0.042 });
    expect(oddsOf([])).toMatchObject({ n: 0, pUp: 0 });
  });

  it('says buy only with enough matches, good odds and a gain after costs', () => {
    const odds = { n: 25, pUp: 0.72, median: 0.031, p10: -0.024, p90: 0.07 };
    expect(classify(odds, 150)).toMatchObject({ level: 'buy' });
    expect(classify(odds, 150, 0.5)?.level).toBe('strong_buy');
    expect(classify({ ...odds, n: 10 }, 150)).toBeNull();
    expect(classify({ ...odds, pUp: 0.55 }, 150)).toBeNull();
    // The cost eats the whole gain.
    expect(classify(odds, 400)).toBeNull();
    expect(costOf({ class: 'gold', costBps: null })).toBe(150);
    expect(costOf({ class: 'gold', costBps: 250 })).toBe(250);
  });

  it('switches a dip strategy on where falls bounce back, not on a pure random walk', () => {
    const reverting = walkForward(meanReverting(2500, 3), dip, { horizon: 21, costBps: 50 });
    expect(reverting.out.signals).toBeGreaterThanOrEqual(10);
    expect(survives(reverting.out)).toBe(true);

    const random = walkForward(walk(2500, 11), dip, { horizon: 21, costBps: 150 });
    expect(survives(random.out)).toBe(false);
    expect(random.out.maxDrawdown).toBeLessThanOrEqual(0);
  });
});
