/** What happened after similar past days: the odds a strategy shows. */
export type Odds = {
  /** How many past days matched. */
  n: number;
  /** Share of them that were higher after the horizon (0–1). */
  pUp: number;
  median: number;
  /** The worst 10% and the best 10% (returns as fractions: 0.031 = +3.1%). */
  p10: number;
  p90: number;
};

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/** Return from day i to day i + h. */
export const forwardReturn = (closes: number[], i: number, h: number) => closes[i + h]! / closes[i]! - 1;

export function oddsOf(returns: number[]): Odds {
  const sorted = [...returns].sort((a, b) => a - b);
  return {
    n: sorted.length,
    pUp: sorted.length ? sorted.filter((r) => r > 0).length / sorted.length : 0,
    median: quantile(sorted, 0.5),
    p10: quantile(sorted, 0.1),
    p90: quantile(sorted, 0.9),
  };
}
