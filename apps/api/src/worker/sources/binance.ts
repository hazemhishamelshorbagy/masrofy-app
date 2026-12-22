import type { PriceRow } from '../prices';
import { type Fetch, getText } from './http';

/** Binance's official market-data-only host: same data as api.binance.com, no key, open from any country. */
const BASE = 'https://data-api.binance.vision/api/v3/klines';
const DAY_MS = 86_400_000;

/**
 * Daily closes from Binance's public market data (no key needed), oldest first.
 * Pages through 1,000 days at a time from `since` (or from the first trading day).
 * Today's candle isn't closed yet: its "close" is the latest price, replaced on the next run.
 */
export async function binanceDaily(fetcher: Fetch, pair: string, since?: string): Promise<PriceRow[]> {
  const rows: PriceRow[] = [];
  let start = since ? Date.parse(`${since}T00:00:00Z`) : 0;
  for (let page = 0; page < 20; page++) {
    const text = await getText(fetcher, `${BASE}?symbol=${pair}&interval=1d&limit=1000&startTime=${start}`);
    const candles = JSON.parse(text) as unknown;
    if (!Array.isArray(candles)) throw new Error(`Binance ${pair}: unexpected answer`);
    for (const c of candles) {
      const openTime = Number(c?.[0]);
      const close = Number(c?.[4]);
      if (!Number.isFinite(openTime) || !(close > 0)) throw new Error(`Binance ${pair}: bad candle ${JSON.stringify(c)}`);
      rows.push({ date: new Date(openTime).toISOString().slice(0, 10), close });
    }
    if (candles.length < 1000) break;
    start = Number(candles[candles.length - 1][0]) + DAY_MS;
  }
  return rows;
}
