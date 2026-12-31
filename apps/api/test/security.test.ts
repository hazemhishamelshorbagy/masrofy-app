import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { buildApp, prisma, resetUsers, signUp } from './helpers';

const app = buildApp();
const E = (n: number) => n * 100;
let ahmed: Record<string, string>;
let mona: Record<string, string>;

beforeEach(async () => {
  await resetUsers();
  ahmed = await signUp(app);
  mona = await signUp(app, 'mona@example.com');
});
afterAll(() => prisma.$disconnect());

const as = (auth: Record<string, string>) => ({
  get: (path: string) => request(app).get(path).set(auth),
  post: (path: string, body?: object) => request(app).post(path).set(auth).send(body),
  patch: (path: string, body?: object) => request(app).patch(path).set(auth).send(body),
  del: (path: string) => request(app).delete(path).set(auth),
});

describe('security: one user can’t reach another user’s money', () => {
  it('refuses another user’s accounts, transactions, holdings, goals and alerts', async () => {
    const a = as(ahmed);
    const m = as(mona);
    const account = (await a.post('/accounts', { name: 'CIB', type: 'bank', currency: 'EGP', openingBalanceMinor: E(1_000) })).body.account;
    const expense = (await a.post('/transactions', { type: 'expense', accountId: account.id, amountMinor: E(100), categoryId: 'food', occurredAt: '2026-12-20T12:00:00Z' })).body.transaction;
    const holding = (await a.post('/holdings', { kind: 'gold', milligrams: 1_000, karat: 21, costMinor: E(500), boughtOn: '2026-12-01' })).body.item;
    const alert = (await a.post('/alerts', { assetSymbol: 'USD_EGP', direction: 'above', target: 999 })).body.alert;
    const goal = (await a.post('/goals', { type: 'other', name: 'Car', targetMinor: E(100_000) })).body.item;
    expect(goal.id).toBeTruthy();
    const monaAccount = (await m.post('/accounts', { name: 'NBE', type: 'bank', currency: 'EGP', openingBalanceMinor: 0 })).body.account;

    // Reading
    expect((await m.get(`/accounts/${account.id}`)).status).toBe(404);
    expect((await m.get(`/transactions/${expense.id}`)).status).toBe(404);
    expect((await m.get('/transactions')).body.items).toEqual([]);
    expect((await m.get('/holdings')).body.holdings.items).toEqual([]);
    expect((await m.get('/alerts')).body.alerts).toEqual([]);
    // Changing or deleting
    expect((await m.patch(`/accounts/${account.id}`, { name: 'Mine' })).status).toBe(404);
    expect((await m.del(`/transactions/${expense.id}`)).status).toBe(404);
    expect((await m.post(`/holdings/${holding.id}/sell`, { soldOn: '2026-12-22', amountMinor: E(600) })).status).toBe(404);
    expect((await m.del(`/alerts/${alert.id}`)).status).toBe(404);
    // Using Ahmed's ids inside her own requests
    expect((await m.post('/transactions', { type: 'expense', accountId: account.id, amountMinor: E(1), categoryId: 'food', occurredAt: '2026-12-20T12:00:00Z' })).status).toBeGreaterThanOrEqual(400);
    expect(
      (await m.post('/transactions', { type: 'transfer', accountId: monaAccount.id, toAccountId: account.id, amountMinor: E(1), toAmountMinor: E(1), occurredAt: '2026-12-20T12:00:00Z' })).status,
    ).toBeGreaterThanOrEqual(400);
    expect((await m.post('/transactions', { type: 'refund', accountId: monaAccount.id, amountMinor: E(1), refundOfId: expense.id, occurredAt: '2026-12-21T12:00:00Z' })).status).toBeGreaterThanOrEqual(400);
    expect((await m.post('/holdings', { kind: 'gold', milligrams: 1_000, karat: 21, costMinor: E(500), boughtOn: '2026-12-01', paidFromAccountId: account.id })).status).toBeGreaterThanOrEqual(400);
    expect((await m.post(`/goals/${goal.id}/contributions`, { amountMinor: E(1) })).status).toBeGreaterThanOrEqual(400);
    expect((await m.patch(`/goals/${goal.id}`, { type: 'other', name: 'Mine', targetMinor: E(1) })).status).toBe(404);

    // Ahmed's money is untouched.
    const after = (await a.get(`/accounts/${account.id}`)).body.account;
    expect(after.balanceMinor).toBe(E(900));
    expect((await a.get('/alerts')).body.alerts).toHaveLength(1);
  });

  it('needs a valid sign-in everywhere and never shows internal errors', async () => {
    for (const path of ['/accounts', '/transactions', '/holdings', '/alerts', '/me', '/me/export', '/dashboard', '/zakat']) {
      expect((await request(app).get(path)).status).toBe(401);
      expect((await request(app).get(path).set('Authorization', 'Bearer not-a-token')).status).toBe(401);
    }
    const bad = await request(app).post('/accounts').set(ahmed).set('Content-Type', 'application/json').send('{"name":');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_JSON');
    // Bodies over 100 KB are refused.
    const big = await request(app).post('/transactions').set(ahmed).send({ note: 'x'.repeat(200_000) });
    expect(big.status).toBe(413);
    // Security headers from helmet, and no "X-Powered-By: Express".
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('limits deleting the account to 5 tries per 15 minutes', async () => {
    // A production-like app (the test app has room for hundreds of requests).
    const strict = createApp({ env: { ...loadEnv(), NODE_ENV: 'production' }, prisma, googleVerifier: null });
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push((await request(strict).post('/me/delete').set(ahmed).send({ email: 'ahmed@example.com', password: 'wrong' })).status);
    }
    expect(codes).toEqual([400, 400, 400, 400, 400, 429]);
  });
});
