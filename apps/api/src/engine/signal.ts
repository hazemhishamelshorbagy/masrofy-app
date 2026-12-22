import type { SignalLevel } from '@masrofy/shared';

import type { Odds } from './odds';

/** Fixed before any backtest; the backtest then decides which strategy/asset pairs are switched on. */
export const THRESHOLDS = {
  minMatches: 15,
  buyPUp: 0.58,
  strongPUp: 0.65,
  /** Strong only when the expected gain after costs is at least 1%. */
  strongNet: 0.01,
  strongNews: 0.2,
};

/**
 * BUY when the odds are good and the median gain beats the cost; STRONG when clearly so and the
 * news agrees; mostly-bad news holds a BUY back. News = (up − down) / headlines of the last 3 days,
 * 0 when there are too few. Null = wait.
 */
export function classify(odds: Odds, costBps: number, news = 0): { level: SignalLevel; net: number } | null {
  const net = odds.median - costBps / 10_000;
  if (odds.n < THRESHOLDS.minMatches) return null;
  if (odds.pUp >= THRESHOLDS.strongPUp && net >= THRESHOLDS.strongNet && news > THRESHOLDS.strongNews) return { level: 'strong_buy', net };
  if (odds.pUp >= THRESHOLDS.buyPUp && net > 0 && news >= 0) return { level: 'buy', net };
  return null;
}
