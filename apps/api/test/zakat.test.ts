import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers, signUp } from './helpers';

/** The fixed "now": 22 Dec 2026, 2 pm in Cairo. */
const now = new Date('2026-12-22T14:00:00+02:00');
const app = buildApp(null, () => now);
const E = (egp: number) => egp * 100;
let auth: Record<string, string>;
let cashId: string;

beforeEach(async () => {
  await resetUsers();
  auth = await signUp(app);
  cashId = (
    await request(app).post('/accounts').set(auth).send({ name: 'Cash', type: 'cash', currency: 'EGP', openingBalanceMinor: E(300_000) })
  ).body.account.id;
});
afterAll(() => prisma.$disconnect());

async function call(method: 'get' | 'post' | 'put' | 'delete' | 'patch', path: string, body?: object, expected = 200) {
  const res = await request(app)[method](path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}
const profile = { goldPrice21Minor: E(4200), goldPriceDate: '2026-12-20', hawlStartDate: '2026-06-01' };

describe('zakat', () => {
  it('is off until the user turns it on, and needs a gold price for the nisab', async () => {
    let z = (await call('get', '/zakat')).zakat;
    expect(z).toMatchObject({ enabled: false, profile: null, assets: [], payments: [] });
    expect(z.estimate).toMatchObject({ accountsMinor: E(300_000), nisabMinor: null, aboveNisab: null, dueMinor: 0 });

    expect((await call('patch', '/me', { faithLayerEnabled: true })).user.faithLayerEnabled).toBe(true);
    const saved = (await call('put', '/zakat/profile', profile)).profile;
    expect(saved).toEqual({ ...profile, nisabKarat: 21, subtractDueDebts: true });

    z = (await call('get', '/zakat')).zakat;
    expect(z.enabled).toBe(true);
    // 300,000 < nisab of 85 g × 4,200 = 357,000
    expect(z.estimate).toMatchObject({ nisabMinor: E(357_000), aboveNisab: false, dueMinor: 0 });
    expect(z.estimate.hawl).toMatchObject({ dueDate: '2027-05-21', percent: 58 });
  });

  it('adds gold and other assets, subtracts debts due now, and gives 2.5%', async () => {
    await call('put', '/zakat/profile', profile);
    const gold = (await call('post', '/zakat/assets', { kind: 'gold', label: 'Wedding gold', milligrams: 20_000, karat: 21 }, 201)).item;
    expect(gold).toMatchObject({ kind: 'gold', milligrams: 20_000, karat: 21, valueMinor: null });
    await call('post', '/zakat/assets', { kind: 'certificates', label: 'NBE certificate', currency: 'EGP', valueMinor: E(100_000) }, 201);
    await call('post', '/zakat/assets', { kind: 'gold', milligrams: 5000, karat: 30 }, 400);
    await call('post', '/debts', { name: 'Loan', kind: 'loan', instalmentMinor: E(4000), remainingMinor: E(90_000), dueDay: 5 }, 201);

    let z = (await call('get', '/zakat')).zakat;
    expect(z.assets.map((a: { baseValueMinor: number }) => a.baseValueMinor)).toEqual([E(84_000), E(100_000)]);
    // 300,000 + 84,000 + 100,000 − 4,000 = 480,000 → 12,000
    expect(z.estimate).toMatchObject({ assetsMinor: E(184_000), debtsDueMinor: E(4000), zakatableMinor: E(480_000), aboveNisab: true, dueMinor: E(12_000) });
    expect(z.estimate.monthlySetAsideMinor).toBe(E(2400)); // 5 months to May

    await call('put', '/zakat/profile', { ...profile, subtractDueDebts: false });
    z = (await call('get', '/zakat')).zakat;
    expect(z.estimate.debtsDueMinor).toBe(0);

    await call('put', `/zakat/assets/${gold.id}`, { kind: 'gold', milligrams: 10_000, karat: 24 }, 200);
    z = (await call('get', '/zakat')).zakat;
    expect(z.assets[0].baseValueMinor).toBe(E(48_000));
    await call('delete', `/zakat/assets/${gold.id}`, undefined, 204);
    expect((await call('get', '/zakat/assets')).assets).toHaveLength(1);
  });

  it('skips amounts in a currency with no rate, and says so', async () => {
    await call('put', '/zakat/profile', profile);
    await call('post', '/zakat/assets', { kind: 'crypto', label: 'Binance', currency: 'USD', valueMinor: 50_000 }, 201);
    const z = (await call('get', '/zakat')).zakat;
    expect(z.assets[0].baseValueMinor).toBeNull();
    expect(z.missingRates).toEqual(['USD']);
  });

  it('records payments (optionally as a charity expense) and counts giving', async () => {
    await call('put', '/zakat/profile', profile);
    await call('post', '/zakat/assets', { kind: 'certificates', label: 'Cert', currency: 'EGP', valueMinor: E(100_000) }, 201);

    const plain = (await call('post', '/zakat/payments', { amountMinor: E(2000), recipient: 'Orphanage' }, 201)).payment;
    expect(plain.transactionId).toBeNull();
    const fromCash = (await call('post', '/zakat/payments', { amountMinor: E(3000), accountId: cashId }, 201)).payment;
    const expense = (await call('get', `/transactions/${fromCash.transactionId}`)).transaction;
    expect(expense).toMatchObject({ type: 'expense', categoryId: 'charity', amountMinor: E(3000), merchant: 'Zakat' });
    expect((await call('delete', `/transactions/${expense.id}`, undefined, 409)).error.code).toBe('ZAKAT_PAYMENT');

    // Other charity is sadaqa.
    await call('post', '/transactions', { type: 'expense', accountId: cashId, amountMinor: E(500), categoryId: 'charity', occurredAt: '2026-12-20T12:00:00+02:00' }, 201);

    let z = (await call('get', '/zakat')).zakat;
    // 300,000 − 3,000 (paid from cash) − 500 + 100,000 + 5,000 paid (added back) = 401,500 → 10,037.50
    expect(z.estimate).toMatchObject({ zakatableMinor: E(401_500), dueMinor: 1_003_750, paidMinor: E(5000), leftMinor: 1_003_750 - E(5000) });
    expect(z.giving).toEqual({ year: 2026, zakatMinor: E(5000), sadaqaMinor: E(500) });

    await call('delete', `/zakat/payments/${fromCash.id}`, undefined, 204);
    await call('get', `/transactions/${expense.id}`, undefined, 404);
    z = (await call('get', '/zakat')).zakat;
    expect(z.payments).toHaveLength(1);
    expect(z.estimate.paidMinor).toBe(E(2000));
  });

  it('pays only from an account in the base currency, and only your own', async () => {
    const usd = (await request(app).post('/accounts').set(auth).send({ name: 'USD', type: 'bank', currency: 'USD', openingBalanceMinor: 10_000 })).body.account;
    const res = await call('post', '/zakat/payments', { amountMinor: E(100), accountId: usd.id }, 400);
    expect(res.error.code).toBe('ZAKAT_ACCOUNT_CURRENCY');

    const other = await signUp(app, 'mona@example.com');
    const payment = (await call('post', '/zakat/payments', { amountMinor: E(100) }, 201)).payment;
    expect((await request(app).delete(`/zakat/payments/${payment.id}`).set(other)).status).toBe(404);
    expect((await request(app).get('/zakat').set(other)).body.zakat.payments).toEqual([]);
  });
});
