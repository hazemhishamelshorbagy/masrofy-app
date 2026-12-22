import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { checkAlerts } from '../src/services/alerts-service';
import { buildApp, prisma, resetUsers, signUp } from './helpers';

/** The fixed "now": 22 Dec 2026, 2 pm in Cairo. */
const now = new Date('2026-12-22T14:00:00+02:00');
const app = buildApp(null, () => now);
const day = (d: string) => new Date(`${d}T00:00:00Z`);
let auth: Record<string, string>;

async function call(method: 'get' | 'post' | 'delete', path: string, body?: object, expected = 200) {
  const res = await request(app)[method](path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}

/** Test data only: a made-up price for a market on a day. */
async function setPrice(symbol: string, date: string, close: number) {
  const asset = await prisma.asset.upsert({ where: { symbol }, create: { symbol, name: symbol, class: 'gold', currency: 'EGP' }, update: {} });
  await prisma.assetPrice.upsert({
    where: { assetId_date: { assetId: asset.id, date: day(date) } },
    create: { assetId: asset.id, date: day(date), close, source: 'test' },
    update: { close },
  });
}

async function resetPrices() {
  await prisma.opportunity.deleteMany();
  await prisma.backtestRun.deleteMany();
  await prisma.asset.deleteMany();
}
beforeEach(async () => {
  await resetPrices();
  await resetUsers();
  auth = await signUp(app);
});
afterAll(async () => {
  await resetPrices();
  await prisma.$disconnect();
});

describe('price alerts', () => {
  it('watches 21K gold, goes off once reached, and can be dismissed or watched again', async () => {
    // 24K at 6,160 → 21K at 5,390.
    await setPrice('GOLD24_EGP', '2026-12-22', 6160);
    const { alert } = await call('post', '/alerts', { assetSymbol: 'GOLD21_EGP', direction: 'below', target: 5300 }, 201);
    expect(alert).toMatchObject({ status: 'waiting', price: 5390, priceDate: '2026-12-22', hitOn: null });
    // Already there: refused instead of going off at once.
    await call('post', '/alerts', { assetSymbol: 'GOLD21_EGP', direction: 'above', target: 5000 }, 400);
    await call('post', '/alerts', { assetSymbol: 'NOPE', direction: 'above', target: 1 }, 400);

    // Next day 24K drops to 6,000 → 21K 5,250: the worker's check marks it reached.
    await setPrice('GOLD24_EGP', '2026-12-23', 6000);
    expect(await checkAlerts(prisma)).toBe(1);
    expect(await checkAlerts(prisma)).toBe(0);
    let { alerts } = await call('get', '/alerts');
    expect(alerts).toMatchObject([{ id: alert.id, status: 'hit', hitOn: '2026-12-23', hitPrice: 5250, price: 5250 }]);

    await call('post', `/alerts/${alert.id}/seen`);
    ({ alerts } = await call('get', '/alerts'));
    expect(alerts[0].status).toBe('seen');

    // Watch again: waiting until the price is reached from now on.
    expect((await call('post', `/alerts/${alert.id}/rearm`)).alert).toMatchObject({ status: 'waiting', hitOn: null });
    await call('delete', `/alerts/${alert.id}`, undefined, 204);
    expect((await call('get', '/alerts')).alerts).toEqual([]);
  });

  it('only counts prices from the day it was set, and keeps alerts private', async () => {
    await setPrice('EGX_COMI', '2026-12-20', 130);
    // Set on 22 Dec "above 125" while the latest saved price (20 Dec) is 130: refused as already above.
    await call('post', '/alerts', { assetSymbol: 'EGX_COMI', direction: 'above', target: 125 }, 400);
    // Only prices from the day it was set on count: a 21 Dec price of 136 doesn’t set it off.
    const { alert } = await call('post', '/alerts', { assetSymbol: 'EGX_COMI', direction: 'above', target: 135 }, 201);
    await setPrice('EGX_COMI', '2026-12-21', 136);
    expect(await checkAlerts(prisma)).toBe(0);
    await setPrice('EGX_COMI', '2026-12-22', 136);
    expect(await checkAlerts(prisma)).toBe(1);

    const other = await signUp(app, 'other@example.com');
    const res = await request(app).post(`/alerts/${alert.id}/seen`).set(other);
    expect(res.status).toBe(404);
  });
});
