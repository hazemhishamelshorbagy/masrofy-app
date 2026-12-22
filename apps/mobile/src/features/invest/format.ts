/** 310 → "+3.1%", −240 → "−2.4%" */
export function signedPercent(bps: number): string {
  const value = Math.abs(bps) / 100;
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
  return bps > 0 ? `+${text}%` : bps < 0 ? `−${text}%` : '0%';
}

/** 7200 → "72%" */
export const percent = (bps: number) => `${Math.round(bps / 100)}%`;

/** A market price: 2 decimals under 1,000, none above; dollars with "$". */
export function priceText(close: number, currency: string): string {
  const digits = close >= 1000 ? 0 : 2;
  const n = close.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return currency === 'USD' ? `$${n}` : `${currency} ${n}`;
}

/** Merge two ranked lists into one, highest score first (stable within each list). */
export function mergeByScore<A extends { score: number }, B extends { score: number }>(a: A[], b: B[]): (A | B)[] {
  return [...a, ...b].sort((x, y) => y.score - x.score);
}
