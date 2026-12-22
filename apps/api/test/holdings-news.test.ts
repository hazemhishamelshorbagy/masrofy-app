import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import type { Fetch } from '../src/worker/sources/http';
import { newsTone, parseRss, syncNews, toneOf } from '../src/worker/sources/news';
import { buildApp, prisma, resetUsers, signUp } from './helpers';

/** The fixed "now": 22 Dec 2026, 2 pm in Cairo. */
const now = new Date('2026-12-22T14:00:00+02:00');
const app = buildApp(null, () => now);
const E = (egp: number) => egp * 100;
const day = (d: string) => new Date(`${d}T00:00:00Z`);
let auth: Record<string, string>;

async function call(method: 'get' | 'post' | 'put' | 'delete', path: string, body?: object, expected = 200) {
  const res = await request(app)[method](path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}

/** Test data only: made-up prices for the markets holdings are valued with. */
async function seedPrices(rows: Record<string, { cls: 'gold' | 'fx' | 'crypto' | 'silver' | 'stock'; currency: string; closes: [string, number][] }>) {
  for (const [symbol, r] of Object.entries(rows)) {
    const asset = await prisma.asset.create({ data: { symbol, name: symbol, class: r.cls, currency: r.currency } });
    await prisma.assetPrice.createMany({ data: r.closes.map(([d, close]) => ({ assetId: asset.id, date: day(d), close, source: 'test' })) });
  }
}

async function resetAll() {
  await prisma.newsItem.deleteMany();
  await prisma.opportunity.deleteMany();
  await prisma.backtestRun.deleteMany();
  await prisma.asset.deleteMany();
}
beforeEach(async () => {
  await resetAll();
  await resetUsers();
  auth = await signUp(app);
});
afterAll(async () => {
  await resetAll();
  await prisma.$disconnect();
});

describe('holdings', () => {
  it('buys from an account, sells part into another, and keeps balances and totals right', async () => {
    await seedPrices({ GOLD24_EGP: { cls: 'gold', currency: 'EGP', closes: [['2026-12-22', 6000]] } });
    const cib = (await call('post', '/accounts', { name: 'CIB', type: 'bank', currency: 'EGP', openingBalanceMinor: E(100_000) }, 201)).account;
    const cash = (await call('post', '/accounts', { name: 'Cash', type: 'cash', currency: 'EGP', openingBalanceMinor: 0 }, 201)).account;
    const usd = (await call('post', '/accounts', { name: 'USD', type: 'bank', currency: 'USD', openingBalanceMinor: 0 }, 201)).account;
    const balance = async (id: string) =>
      (await call('get', '/accounts')).accounts.find((a: { id: string }) => a.id === id).balanceMinor;

    // 20 g of 24K for 100,000, paid from CIB.
    const gold = (await call('post', '/holdings', { kind: 'gold', milligrams: 20_000, karat: 24, costMinor: E(100_000), boughtOn: '2026-11-01', paidFromAccountId: cib.id }, 201)).item;
    expect(gold.paidFromAccountId).toBe(cib.id);
    expect(await balance(cib.id)).toBe(0);
    // Not spending: net worth just moves from the account to the gold (20 g × 6,000).
    expect((await call('get', '/net-worth')).netWorth).toMatchObject({ accountsTotalMinor: 0, holdingsMinor: E(120_000) });
    const { items: moves } = await call('get', `/transactions?accountId=${cib.id}`);
    expect(moves).toMatchObject([{ type: 'invest', amountMinor: E(100_000), holdingId: gold.id, note: 'Gold 24K, 20 g' }]);
    await call('delete', `/transactions/${moves[0].id}`, undefined, 409);
    await call('post', '/holdings', { kind: 'gold', milligrams: 1000, karat: 24, costMinor: E(6_000), boughtOn: '2026-11-01', paidFromAccountId: usd.id }, 400);

    // Sell 5 g for 29,000 into cash: that part's cost is 25,000 → gain 4,000.
    await call('post', `/holdings/${gold.id}/sell`, { soldOn: '2026-12-20', amountMinor: E(29_000), toAccountId: cash.id, part: 5_000 });
    await call('post', `/holdings/${gold.id}/sell`, { soldOn: '2026-12-20', amountMinor: E(1), part: 50_000 }, 400);
    const { holdings } = await call('get', '/holdings');
    expect(holdings.items).toMatchObject([{ id: gold.id, milligrams: 15_000, costMinor: E(75_000), valueMinor: E(90_000) }]);
    expect(holdings.sold).toMatchObject([{ milligrams: 5_000, costMinor: E(25_000), gainMinor: E(4_000), sale: { soldOn: '2026-12-20', amountMinor: E(29_000), toAccountId: cash.id } }]);
    expect(holdings.realizedGainMinor).toBe(E(4_000));
    expect(await balance(cash.id)).toBe(E(29_000));
    const notes = (await call('get', '/transactions')).items.map((t: { type: string; amountMinor: number; note: string }) => [t.type, t.amountMinor, t.note]);
    expect(notes).toEqual(
      expect.arrayContaining([
        ['divest', E(29_000), 'Gold 24K, 5 g'],
        ['invest', E(75_000), 'Gold 24K, 15 g'],
        ['invest', E(25_000), 'Gold 24K, 5 g'],
      ]),
    );
    // The purchase is split between the two items; the account's total stays 100,000 out.
    expect(await balance(cib.id)).toBe(0);
    expect((await call('get', '/net-worth')).netWorth).toMatchObject({ accountsTotalMinor: E(29_000), holdingsMinor: E(90_000) });

    // Undo the sale: the money leaves cash again and the 5 g are owned again.
    const sold = holdings.sold[0];
    await call('put', `/holdings/${sold.id}`, { kind: 'gold', milligrams: 5_000, karat: 24, costMinor: E(25_000), boughtOn: '2026-11-01' }, 409);
    await call('post', `/holdings/${sold.id}/unsell`);
    expect(await balance(cash.id)).toBe(0);
    expect((await call('get', '/holdings')).holdings.totalValueMinor).toBe(E(120_000));

    // Deleting an item takes its purchase back too.
    await call('delete', `/holdings/${sold.id}`, undefined, 204);
    expect(await balance(cib.id)).toBe(E(25_000));
  });

  it('values silver and EGX shares, and sells shares in whole numbers', async () => {
    await seedPrices({
      SILVER999_EGP: { cls: 'silver', currency: 'EGP', closes: [['2026-12-22', 70]] },
      EGX_COMI: { cls: 'stock', currency: 'EGP', closes: [['2026-12-21', 120], ['2026-12-22', 125]] },
    });
    const silver = (await call('post', '/holdings', { kind: 'silver', milligrams: 100_000, fineness: 925, costMinor: E(6_000), boughtOn: '2026-10-01' }, 201)).item;
    expect(silver).toMatchObject({ valueMinor: E(6_475), gainMinor: E(475) });
    const cib = (await call('post', '/holdings', { kind: 'stock', assetSymbol: 'EGX_COMI', quantity: 100, costMinor: E(11_000), boughtOn: '2026-10-01' }, 201)).item;
    expect(cib).toMatchObject({ valueMinor: E(12_500), gainMinor: E(1_500), priceDate: '2026-12-22' });
    await call('post', `/holdings/${cib.id}/sell`, { soldOn: '2026-12-22', amountMinor: E(100), part: 0.5 }, 400);
    await call('post', `/holdings/${cib.id}/sell`, { soldOn: '2026-12-22', amountMinor: E(5_000), part: 40 });
    const { holdings } = await call('get', '/holdings');
    expect(holdings.items.find((h: { id: string }) => h.id === cib.id)).toMatchObject({ quantity: 60, costMinor: E(6_600) });
    expect(holdings.sold[0]).toMatchObject({ quantity: 40, costMinor: E(4_400), gainMinor: E(600) });
  });

  it('values a fund at the typed unit price and sells a certificate whole', async () => {
    const fund = (await call('post', '/holdings', { kind: 'fund', label: 'Money market', quantity: 100, unitPriceMinor: 15_000, priceOn: '2026-12-20', costMinor: E(14_000), boughtOn: '2026-06-01' }, 201)).item;
    expect(fund).toMatchObject({ valueMinor: E(15_000), gainMinor: E(1_000), priceDate: '2026-12-20' });
    await call('post', '/holdings', { kind: 'fund', label: '', quantity: 1, unitPriceMinor: 1, priceOn: '2026-12-20', costMinor: 0, boughtOn: '2026-06-01' }, 400);
    const cert = (await call('post', '/holdings', { kind: 'certificate', label: 'Bank', costMinor: E(100_000), rateBps: 2400, termMonths: 36, payout: 'monthly', boughtOn: '2026-01-10' }, 201)).item;
    await call('post', `/holdings/${cert.id}/sell`, { soldOn: '2026-12-15', amountMinor: E(99_000), part: 1 }, 400);
    // Broken early: 11 payments of 2,000 received, 1,000 lost on the way out.
    const broken = (await call('post', `/holdings/${cert.id}/sell`, { soldOn: '2026-12-15', amountMinor: E(99_000) })).item;
    expect(broken).toMatchObject({ valueMinor: 0, gainMinor: E(21_000) });
    await call('post', `/holdings/${cert.id}/sell`, { soldOn: '2026-12-16', amountMinor: E(1) }, 409);
    expect((await call('get', '/holdings')).holdings).toMatchObject({ totalValueMinor: E(15_000), realizedGainMinor: E(21_000) });
  });

  it('values gold, dollars, crypto and certificates, and adds them to net worth and zakat', async () => {
    await seedPrices({
      GOLD24_EGP: { cls: 'gold', currency: 'EGP', closes: [['2026-12-22', 6000]] },
      USD_EGP: { cls: 'fx', currency: 'EGP', closes: [['2026-12-22', 50]] },
      BTC_USDT: { cls: 'crypto', currency: 'USD', closes: [['2026-12-22', 40_000]] },
    });
    await call('post', '/accounts', { name: 'CIB', type: 'bank', currency: 'EGP', openingBalanceMinor: E(100_000) }, 201);
    // 10 g of 21K bought for 50,000 → worth 52,500 at 5,250 a gram.
    const gold = (await call('post', '/holdings', { kind: 'gold', milligrams: 10_000, karat: 21, costMinor: E(50_000), boughtOn: '2026-06-01' }, 201)).item;
    expect(gold).toMatchObject({ valueMinor: E(52_500), gainMinor: E(2_500), priceDate: '2026-12-22' });
    await call('post', '/holdings', { kind: 'fx', assetSymbol: 'USD_EGP', quantity: 100, costMinor: E(4_800), boughtOn: '2026-03-01' }, 201);
    await call('post', '/holdings', { kind: 'crypto', assetSymbol: 'BTC_USDT', quantity: 0.01, costMinor: E(25_000), boughtOn: '2026-03-01' }, 201);
    // 100,000 at 24% paid monthly since 10 Jan: 11 payments of 2,000 so far.
    const cert = (await call('post', '/holdings', { kind: 'certificate', label: 'Bank', costMinor: E(100_000), rateBps: 2400, termMonths: 12, payout: 'monthly', boughtOn: '2026-01-10' }, 201)).item;
    expect(cert).toMatchObject({ valueMinor: E(100_000), gainMinor: E(22_000), certificate: { maturesOn: '2027-01-10', nextPayout: { date: '2027-01-10', amountMinor: E(2_000) } } });

    const { holdings } = await call('get', '/holdings');
    // 52,500 + 5,000 + 20,000 + 100,000
    // Gains: gold +2,500, dollars +200, bitcoin −5,000, certificate interest +22,000.
    expect(holdings).toMatchObject({ totalValueMinor: E(177_500), totalCostMinor: E(179_800), totalGainMinor: E(19_700), unpricedCount: 0 });

    const { netWorth } = await call('get', '/net-worth');
    expect(netWorth).toMatchObject({ totalMinor: E(277_500), accountsTotalMinor: E(100_000), holdingsMinor: E(177_500) });

    // Zakat: gold at the zakat settings' price (5,000 a gram for 21K), the rest at market prices.
    await call('put', '/zakat/profile', { nisabKarat: 21, goldPrice21Minor: E(5_000), goldPriceDate: '2026-12-22', subtractDueDebts: true });
    const { zakat } = await call('get', '/zakat');
    expect(zakat.holdingsMinor).toBe(E(50_000 + 5_000 + 20_000 + 100_000));
    expect(zakat.estimate.zakatableMinor).toBe(E(100_000 + 175_000));

    await call('put', `/holdings/${gold.id}`, { kind: 'gold', milligrams: 20_000, karat: 24, costMinor: E(100_000), boughtOn: '2026-06-01' });
    await call('delete', `/holdings/${cert.id}`, undefined, 204);
    expect((await call('get', '/holdings')).holdings.items).toHaveLength(3);
  });

  it('rejects bad holdings and other users’ holdings', async () => {
    await call('post', '/holdings', { kind: 'gold', milligrams: 1000, karat: 22, costMinor: 1, boughtOn: '2026-01-01' }, 400);
    await call('post', '/holdings', { kind: 'fx', assetSymbol: 'EUR_EGP', quantity: 1, costMinor: 1, boughtOn: '2026-01-01' }, 400);
    await call('post', '/holdings', { kind: 'certificate', label: 'Bank', costMinor: E(1000), rateBps: 0, termMonths: 12, payout: 'monthly', boughtOn: '2026-01-01' }, 400);
    const mine = (await call('post', '/holdings', { kind: 'fx', assetSymbol: 'USD_EGP', quantity: 5, costMinor: 1, boughtOn: '2026-01-01' }, 201)).item;
    // No USD price yet: no value, left out of the total.
    expect(mine.valueMinor).toBeNull();
    expect((await call('get', '/holdings')).holdings.unpricedCount).toBe(1);
    auth = await signUp(app, 'other@example.com');
    await call('delete', `/holdings/${mine.id}`, undefined, 404);
  });
});

describe('certificate comparison', () => {
  it('compares a rate with inflation and with what gold and the dollar did', async () => {
    await seedPrices({
      GOLD24_EGP: { cls: 'gold', currency: 'EGP', closes: [['2026-12-01', 6000], ['2026-12-22', 6100]] },
      USD_EGP: { cls: 'fx', currency: 'EGP', closes: [['2025-12-01', 48], ['2025-12-22', 50], ['2026-12-22', 54]] },
    });
    let { comparison } = await call('get', '/invest/compare-certificate?rateBps=2200&termMonths=12');
    expect(comparison).toMatchObject({ rateBps: 2200, termMonths: 12, termReturnBps: 2200, inflationBps: null, realYearlyBps: null });
    expect(comparison.past).toEqual([
      // Only 3 weeks of local gold so far: not enough for a year.
      { symbol: 'GOLD24_EGP', name: 'GOLD24_EGP', returnBps: null, fromDate: null, historySince: '2026-12-01' },
      { symbol: 'USD_EGP', name: 'USD_EGP', returnBps: 800, fromDate: '2025-12-22', historySince: '2025-12-01' },
    ]);
    await prisma.user.updateMany({ data: { inflationRateBps: 1350 } });
    ({ comparison } = await call('get', '/invest/compare-certificate?rateBps=2200&termMonths=6'));
    expect(comparison).toMatchObject({ termReturnBps: 1100, inflationBps: 1350, realYearlyBps: 749 });
    await call('get', '/invest/compare-certificate?rateBps=0&termMonths=6', undefined, 400);
  });
});

// Test data only: a cut-down Google News feed with made-up headlines.
const rss = (items: [string, string, string][]) =>
  `<rss><channel><title>feed</title>${items
    .map(([title, source, date], i) => `<item><title>${title} - ${source}</title><link>https://news.example/${i}</link><pubDate>${date}</pubDate><source url="https://x">${source}</source></item>`)
    .join('')}</channel></rss>`;

describe('news', () => {
  it('reads feeds and tells up from down in Arabic and English', () => {
    const items = parseRss(rss([['ارتفاع سعر الذهب &amp; الفضة', 'اليوم', 'Tue, 22 Dec 2026 08:00:00 GMT']]));
    expect(items).toEqual([{ title: 'ارتفاع سعر الذهب & الفضة', link: 'https://news.example/0', source: 'اليوم', publishedAt: new Date('2026-12-22T08:00:00Z') }]);
    expect(toneOf('تراجع سعر الدولار مقابل الجنيه')).toBe(-1);
    expect(toneOf('Gold rallies to a record high')).toBe(1);
    expect(toneOf('Gold extends losses on rate-hike bets')).toBe(-1);
    expect(toneOf('سعر الذهب اليوم الثلاثاء')).toBe(0);
    expect(toneOf('Bitcoin rises after it fell')).toBe(0);
  });

  it('saves headlines once, scores the last 3 days, and lets good news make a chance strong', async () => {
    const good = rss(Array.from({ length: 6 }, (_, i) => [`ارتفاع سعر الذهب ${i}`, 'جريدة', 'Mon, 21 Dec 2026 10:00:00 GMT'] as [string, string, string]));
    const fetcher: Fetch = async (url) => ({ ok: true, status: 200, text: async () => (url.includes('%D8%A7%D9%84%D8%B0%D9%87%D8%A8') ? good : rss([])) });
    expect((await syncNews(prisma, fetcher, now)).saved).toBe(6);
    expect((await syncNews(prisma, fetcher, now)).saved).toBe(0);
    expect(await newsTone(prisma, 'GOLD24_EGP', '2026-12-22')).toEqual({ score: 1, count: 6, up: 6, down: 0 });
    // Too few headlines: no opinion.
    expect((await newsTone(prisma, 'USD_EGP', '2026-12-22')).score).toBe(0);
  });
});
