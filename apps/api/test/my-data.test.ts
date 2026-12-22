import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers, signUp } from './helpers';

const now = new Date('2026-12-22T14:00:00+02:00');
const app = buildApp(null, () => now);
let auth: Record<string, string>;
const E = (n: number) => n * 100;

async function call(method: 'get' | 'post' | 'patch', path: string, body?: object, expected = 200) {
  const res = await request(app)[method](path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res;
}

beforeEach(async () => {
  await resetUsers();
  auth = await signUp(app);
});
afterAll(() => prisma.$disconnect());

/** Test data: an account, an expense with a refund, a transfer and a held certificate. */
async function seed() {
  const cib = (await call('post', '/accounts', { name: 'CIB', type: 'bank', currency: 'EGP', openingBalanceMinor: E(10_000) }, 201)).body.account;
  const cash = (await call('post', '/accounts', { name: 'Cash', type: 'cash', currency: 'EGP', openingBalanceMinor: 0 }, 201)).body.account;
  const food = (
    await call('post', '/transactions', { type: 'expense', accountId: cib.id, amountMinor: E(250), categoryId: 'food', note: '=SUM(A1), lunch', occurredAt: '2026-12-20T12:00:00+02:00' }, 201)
  ).body.transaction;
  await call('post', '/transactions', { type: 'refund', accountId: cib.id, amountMinor: E(50), refundOfId: food.id, occurredAt: '2026-12-21T12:00:00+02:00' }, 201);
  await call('post', '/transactions', { type: 'transfer', accountId: cib.id, toAccountId: cash.id, amountMinor: E(1_000), toAmountMinor: E(1_000), occurredAt: '2026-12-21T13:00:00+02:00' }, 201);
  await call('post', '/holdings', { kind: 'gold', milligrams: 5_000, karat: 21, costMinor: E(25_000), boughtOn: '2026-12-01', paidFromAccountId: cib.id }, 201);
  await call('post', '/alerts', { assetSymbol: 'USD_EGP', direction: 'above', target: 999 }, 201);
}

describe('my data', () => {
  it('exports everything as JSON, without secrets', async () => {
    await seed();
    const res = await call('get', '/me/export?format=json');
    expect(res.headers['content-disposition']).toBe('attachment; filename="masrofy-2026-12-22.json"');
    expect(res.headers['cache-control']).toBe('no-store');
    const data = res.body;
    expect(data.user).toMatchObject({ email: 'ahmed@example.com', name: 'Ahmed' });
    expect(data.accounts).toHaveLength(2);
    expect(data.transactions).toHaveLength(4);
    expect(data.holdings[0]).toMatchObject({ kind: 'gold', milligrams: 5000, costMinor: E(25_000) });
    expect(data.priceAlerts[0]).toMatchObject({ assetSymbol: 'USD_EGP', target: 999 });
    const text = JSON.stringify(data);
    expect(text).not.toMatch(/passwordHash|password_hash|googleSub|tokenHash|\$2[aby]\$/);
  });

  it('exports transactions as a spreadsheet, oldest first, formulas made plain', async () => {
    await seed();
    const res = await call('get', '/me/export?format=csv');
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    const lines = res.text.replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(lines[0]).toBe('date,type,amount,currency,amount_egp,account,to_account,to_amount,category,merchant,note');
    expect(lines).toHaveLength(5);
    expect(lines[1]).toBe('2026-12-01,invest,25000.00,EGP,,CIB,,,,,"Gold 21K, 5 g"');
    expect(lines[2]).toBe(`2026-12-20,expense,250.00,EGP,250.00,CIB,,,Food & groceries,,"'=SUM(A1), lunch"`);
    expect(lines[4]).toBe('2026-12-21,transfer,1000.00,EGP,,CIB,Cash,1000.00,,,');
    await call('get', '/me/export?format=pdf', undefined, 400);
  });

  it('deletes the account and everything in it, only with the right email and password', async () => {
    await seed();
    await call('post', '/me/delete', { email: 'other@example.com', password: 'secret123' }, 400);
    expect((await call('post', '/me/delete', { email: 'ahmed@example.com', password: 'wrong' }, 400)).body.error.code).toBe('WRONG_PASSWORD');
    // Another user's data stays.
    const other = await signUp(app, 'mona@example.com');
    await request(app).post('/accounts').set(other).send({ name: 'NBE', type: 'bank', currency: 'EGP', openingBalanceMinor: 0 }).expect(201);

    await call('post', '/me/delete', { email: 'Ahmed@example.com', password: 'secret123' }, 204);
    expect(await prisma.user.count({ where: { email: 'ahmed@example.com' } })).toBe(0);
    expect(await prisma.transaction.count()).toBe(0);
    expect(await prisma.holding.count()).toBe(0);
    expect(await prisma.account.count()).toBe(1);
    // The old sign-in can't read or write anything now, and can't sign in again.
    await call('get', '/me', undefined, 401);
    await call('post', '/accounts', { name: 'X', type: 'cash', currency: 'EGP', openingBalanceMinor: 0 }, 409);
    await request(app).post('/auth/login').send({ email: 'ahmed@example.com', password: 'secret123' }).expect(401);
  });
});
