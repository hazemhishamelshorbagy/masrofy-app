import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { binanceDaily } from '../src/worker/sources/binance';
import type { Fetch } from '../src/worker/sources/http';
import { parseGoldPage } from '../src/worker/sources/livepriceofgold';
import { syncPrices } from '../src/worker/sources/sync';
import { parseYahooChart, yahooDaily } from '../src/worker/sources/yahoo';
import { buildApp, prisma, resetUsers, signUp } from './helpers';

// Test data only: a cut-down copy of the gold page's markup with made-up prices.
const page = (gold24: string, usd: string) => `
  <tr><td><span>1 GRAM GOLD 24K</span></td><td class="bold3" data-price="GXAUUSD_EGP" data-spread="3.11" data-open="6000">${gold24}</td></tr>
  <td data-price="GXAUUSD_EGP_BID">5800.10</td>
  <td data-price="21GXAUUSD_EGP" data-open="5000"> 5,250.00</td>
  <span data-price="USDEGP" data-spread="2" data-open="50">${usd}</span>
  <td data-price="GXAUUSD_EGP">9,999.00</td>`;

// Test data only: the silver page's markup with a made-up price per gram of 999 silver.
const silverPage = `<td data-price="GXAGUSD_EGP" data-spread="2.5" data-labor="4.75">71.11</td><td data-price="USDEGP">99</td>`;

/** A fake Yahoo chart answer (test data): one close a day from `from`, Cairo time (UTC+2), one day missing a close. */
function yahooChart(fromSec: number, n: number, first = 50) {
  const timestamp = Array.from({ length: n }, (_, i) => fromSec + i * 86_400 + 7 * 3600);
  const close = timestamp.map((_, i) => (i === 1 ? null : first + i));
  return JSON.stringify({ chart: { result: [{ meta: { gmtoffset: 7200, currency: 'EGP' }, timestamp, indicators: { quote: [{ close }] } }], error: null } });
}

const DAY = 86_400_000;
/** Fake Binance candles (test data): `n` days from `start`, closing at 100, 101, 102… */
const candles = (start: number, n: number, first = 100) =>
  Array.from({ length: n }, (_, i) => [start + i * DAY, '1', '1', '1', String(first + i), '1', start + i * DAY + DAY - 1]);

/** A fake network: the gold page, and Binance pages cut at 1,000 candles like the real API. */
function fakeNet(opts: { gold24?: string; usd?: string; goldDown?: boolean; binanceDays?: number } = {}): { fetch: Fetch; urls: string[] } {
  const urls: string[] = [];
  const all = candles(Date.UTC(2020, 0, 1), opts.binanceDays ?? 1500);
  const fetcher: Fetch = async (url) => {
    urls.push(url);
    if (url.includes('livepriceofgold')) {
      if (opts.goldDown) return { ok: false, status: 503, text: async () => '' };
      if (url.includes('silver')) return { ok: true, status: 200, text: async () => silverPage };
      return { ok: true, status: 200, text: async () => page(opts.gold24 ?? '6,222.03', opts.usd ?? '53.8350') };
    }
    if (url.includes('finance.yahoo.com')) {
      const from = Number(new URL(url).searchParams.get('period1'));
      // 300 days of history from 2025-01-01, or just the days since `period1`.
      const start = Math.max(from, Date.UTC(2025, 0, 1) / 1000);
      const days = Math.max(1, 300 - Math.round((start - Date.UTC(2025, 0, 1) / 1000) / 86_400));
      return { ok: true, status: 200, text: async () => yahooChart(start, days) };
    }
    const start = Number(new URL(url).searchParams.get('startTime'));
    const body = all.filter((c) => (c[0] as number) >= start).slice(0, 1000);
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  return { fetch: fetcher, urls };
}

async function resetPrices() {
  await prisma.opportunity.deleteMany();
  await prisma.backtestRun.deleteMany();
  await prisma.asset.deleteMany();
}
beforeEach(resetPrices);
afterAll(async () => {
  await resetPrices();
  await prisma.$disconnect();
});

const closesOf = async (symbol: string) =>
  (await prisma.assetPrice.findMany({ where: { asset: { symbol } }, orderBy: { date: 'asc' } })).map((p) => [p.date.toISOString().slice(0, 10), Number(p.close)]);

describe('price sources', () => {
  it('reads prices off the gold page by their data-price key (first one wins)', () => {
    const prices = parseGoldPage(page('6,222.03', '53.8350'));
    expect(prices).toMatchObject({ GXAUUSD_EGP: 6222.03, GXAUUSD_EGP_BID: 5800.1, '21GXAUUSD_EGP': 5250, USDEGP: 53.835 });
  });

  it('pages through Binance history 1,000 days at a time', async () => {
    const net = fakeNet({ binanceDays: 2500 });
    const rows = await binanceDaily(net.fetch, 'BTCUSDT');
    expect(rows).toHaveLength(2500);
    expect(rows[0]).toEqual({ date: '2020-01-01', close: 100 });
    expect(net.urls.filter((u) => u.includes('binance'))).toHaveLength(3);
    expect(net.urls[0]).toContain('data-api.binance.vision');
  });

  it('reads Yahoo chart closes by the market’s own date, skipping days without a close', async () => {
    const rows = parseYahooChart(yahooChart(Date.UTC(2026, 11, 20) / 1000, 3), 'COMI.CA');
    expect(rows).toEqual([
      { date: '2026-12-20', close: 50 },
      { date: '2026-12-22', close: 52 },
    ]);
    expect(() => parseYahooChart('{"chart":{"result":null,"error":{"description":"No data found"}}}', 'X.CA')).toThrow(/No data found/);
    const net = fakeNet();
    expect(await yahooDaily(net.fetch, 'SI=F')).toHaveLength(299);
    expect(net.urls[0]).toContain('/v8/finance/chart/SI%3DF?period1=1262304000');
  });

  it('saves today’s gold and dollar, full Binance history once, then only new days', async () => {
    const net = fakeNet();
    const first = await syncPrices(prisma, net.fetch, '2026-12-22');
    expect(first.find((r) => r.symbol === 'GOLD24_EGP')).toEqual({ symbol: 'GOLD24_EGP', saved: 1 });
    expect(first.find((r) => r.symbol === 'BTC_USDT')?.saved).toBe(1500);
    expect(await closesOf('USD_EGP')).toEqual([['2026-12-22', 53.835]]);
    // Silver from the same site's silver page; EGX stocks and world silver from Yahoo, all history.
    expect(await closesOf('SILVER999_EGP')).toEqual([['2026-12-22', 71.11]]);
    expect(first.find((r) => r.symbol === 'EGX_COMI')?.saved).toBe(299);
    expect(first.find((r) => r.symbol === 'SILVER_WORLD_USD')?.saved).toBe(299);

    // Later the same day: today's price is replaced; Binance only re-reads from its last day.
    const later = fakeNet({ gold24: '6,250.00' });
    const second = await syncPrices(prisma, later.fetch, '2026-12-22');
    expect(await closesOf('GOLD24_EGP')).toEqual([['2026-12-22', 6250]]);
    expect(second.find((r) => r.symbol === 'BTC_USDT')?.saved).toBe(1);

    // Next day, market shut: the same price isn't saved again.
    const shut = await syncPrices(prisma, fakeNet({ gold24: '6,250.00' }).fetch, '2026-12-23');
    expect(shut.find((r) => r.symbol === 'GOLD24_EGP')?.note).toMatch(/market shut/);
    // A price 40% away is taken as a reading error.
    const wild = await syncPrices(prisma, fakeNet({ gold24: '8,750.00' }).fetch, '2026-12-24');
    expect(wild.find((r) => r.symbol === 'GOLD24_EGP')?.note).toMatch(/too far/);
    expect(await closesOf('GOLD24_EGP')).toHaveLength(1);
  });

  it('keeps going when one source is down', async () => {
    const results = await syncPrices(prisma, fakeNet({ goldDown: true }).fetch, '2026-12-22');
    expect(results.find((r) => r.symbol === 'USD_EGP')?.note).toMatch(/503/);
    expect(results.find((r) => r.symbol === 'ETH_USDT')?.saved).toBe(1500);
  });

  it('shows the latest prices and 21K gold for zakat', async () => {
    await resetUsers();
    const app = buildApp();
    const auth = await signUp(app);
    await syncPrices(prisma, fakeNet({ gold24: '6,000.00' }).fetch, '2026-12-21');
    await syncPrices(prisma, fakeNet({ gold24: '6,120.00' }).fetch, '2026-12-22');
    const res = await request(app).get('/invest/prices').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.prices.map((p: { symbol: string }) => p.symbol).slice(0, 7)).toEqual([
      'GOLD24_EGP',
      'USD_EGP',
      'SILVER999_EGP',
      'SILVER_WORLD_USD',
      'GOLD_WORLD_USD',
      'BTC_USDT',
      'ETH_USDT',
    ]);
    expect(res.body.prices).toHaveLength(15);
    expect(res.body.prices[0]).toMatchObject({ close: 6120, date: '2026-12-22', changeBps: 200, source: 'livepriceofgold' });
    // 6,120 × 21/24 = 5,355 EGP a gram.
    expect(res.body.gold21).toEqual({ priceMinor: 535_500, date: '2026-12-22', source: 'livepriceofgold' });
  });
});
