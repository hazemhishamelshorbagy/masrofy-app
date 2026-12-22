import type { PriceRow } from '../prices';
import { type Fetch, getText } from './http';

/**
 * Yahoo Finance's chart data: daily closes for EGX stocks (COMI.CA…) and world silver (SI=F), with
 * years of history. Unofficial and free: fine for personal use; a public release needs a licensed
 * market-data feed.
 */
const BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';
/** History starts here the first time (enough years for the engine's tests). */
const FIRST_DAY = '2010-01-01';

type Chart = {
  chart?: {
    result?: {
      meta?: { gmtoffset?: number; currency?: string };
      timestamp?: number[];
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
    error?: { description?: string } | null;
  };
};

/** Parse a chart answer into daily closes (dates in the market's own time zone), oldest first. */
export function parseYahooChart(text: string, symbol: string): PriceRow[] {
  const json = JSON.parse(text) as Chart;
  const result = json.chart?.result?.[0];
  if (!result) throw new Error(`Yahoo ${symbol}: ${json.chart?.error?.description ?? 'no data'}`);
  const offset = result.meta?.gmtoffset ?? 0;
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const byDate = new Map<string, number>();
  (result.timestamp ?? []).forEach((ts, i) => {
    const close = closes[i];
    // Days without trading come back as null: skip them.
    if (typeof close !== 'number' || !(close > 0)) return;
    // Yahoo sends float noise (126.48999786): keep 4 decimals, like the exchange's own prices.
    byDate.set(new Date((ts + offset) * 1000).toISOString().slice(0, 10), Math.round(close * 10_000) / 10_000);
  });
  return [...byDate].map(([date, close]) => ({ date, close })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Daily closes from `since` (or from 2010) up to now. */
export async function yahooDaily(fetcher: Fetch, symbol: string, since?: string, now = new Date()): Promise<PriceRow[]> {
  const from = Math.floor(Date.parse(`${since ?? FIRST_DAY}T00:00:00Z`) / 1000);
  const to = Math.floor(now.getTime() / 1000) + 86_400;
  const text = await getText(fetcher, `${BASE}/${encodeURIComponent(symbol)}?period1=${from}&period2=${to}&interval=1d`);
  return parseYahooChart(text, symbol);
}
