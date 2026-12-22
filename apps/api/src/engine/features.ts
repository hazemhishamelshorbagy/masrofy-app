/**
 * Features of a daily price series, computed once for every day.
 * Bars, not calendar days: 5 bars ≈ a week, 21 ≈ a month, 63 ≈ three months, 252 ≈ a year.
 * Everything at index i uses only closes[0..i]: no look-ahead.
 */
export const WEEK = 5;
export const MONTH = 21;
export const QUARTER = 63;
export const YEAR = 252;

export type Features = {
  ret5: number;
  ret21: number;
  ret63: number;
  /** close ÷ moving average − 1 */
  vsMa20: number;
  vsMa50: number;
  vsMa200: number;
  ma50AboveMa200: boolean;
  rsi14: number;
  /** Standard deviation of daily log returns over 21 bars. */
  vol21: number;
  /** close ÷ highest close of the last year − 1 (≤ 0). */
  fromHigh252: number;
};

/** The first index with every feature defined. */
export const WARMUP = 200;

function rolling(closes: number[], window: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    sum += closes[i]!;
    if (i >= window) sum -= closes[i - window]!;
    out.push(i >= window - 1 ? sum / window : null);
  }
  return out;
}

function rsi(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = [null];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const change = closes[i]! - closes[i - 1]!;
    const up = Math.max(change, 0);
    const down = Math.max(-change, 0);
    if (i <= period) {
      gain += up / period;
      loss += down / period;
      out.push(i === period ? (loss === 0 ? 100 : 100 - 100 / (1 + gain / loss)) : null);
    } else {
      // Wilder's smoothing.
      gain = (gain * (period - 1) + up) / period;
      loss = (loss * (period - 1) + down) / period;
      out.push(loss === 0 ? 100 : 100 - 100 / (1 + gain / loss));
    }
  }
  return out;
}

/** Features for every index; null before WARMUP. */
export function computeFeatures(closes: number[]): (Features | null)[] {
  if (closes.some((c) => !(c > 0))) throw new Error('Prices must be positive');
  const ma20 = rolling(closes, 20);
  const ma50 = rolling(closes, 50);
  const ma200 = rolling(closes, 200);
  const r = rsi(closes);
  const logRet = closes.map((c, i) => (i === 0 ? 0 : Math.log(c / closes[i - 1]!)));
  const out: (Features | null)[] = [];
  for (let i = 0; i < closes.length; i++) {
    if (i < WARMUP) {
      out.push(null);
      continue;
    }
    const c = closes[i]!;
    const window = logRet.slice(i - MONTH + 1, i + 1);
    const mean = window.reduce((a, b) => a + b, 0) / window.length;
    const vol = Math.sqrt(window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length);
    let high = 0;
    for (let j = Math.max(0, i - YEAR + 1); j <= i; j++) high = Math.max(high, closes[j]!);
    out.push({
      ret5: c / closes[i - WEEK]! - 1,
      ret21: c / closes[i - MONTH]! - 1,
      ret63: c / closes[i - QUARTER]! - 1,
      vsMa20: c / ma20[i]! - 1,
      vsMa50: c / ma50[i]! - 1,
      vsMa200: c / ma200[i]! - 1,
      ma50AboveMa200: ma50[i]! > ma200[i]!,
      rsi14: r[i]!,
      vol21: vol,
      fromHigh252: c / high - 1,
    });
  }
  return out;
}

/** The numbers compared when looking for "days like today". */
export function featureVector(f: Features): number[] {
  return [f.ret5, f.ret21, f.ret63, f.vsMa50, f.vsMa200, f.rsi14 / 100, f.vol21, f.fromHigh252];
}
