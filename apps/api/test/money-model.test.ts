import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers, signUp } from './helpers';

const app = buildApp();
const NOW = '2026-12-21T10:00:00+02:00';
let auth: Record<string, string>;

beforeEach(async () => {
  await resetUsers();
  auth = await signUp(app);
});
afterAll(() => prisma.$disconnect());

async function createAccount(body: Record<string, unknown>) {
  const res = await request(app).post('/accounts').set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.account as { id: string };
}
async function addTx(body: Record<string, unknown>, expected = 201) {
  const res = await request(app).post('/transactions').set(auth).send({ occurredAt: NOW, ...body });
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}
async function balances(): Promise<Record<string, number>> {
  const res = await request(app).get('/accounts').set(auth);
  return Object.fromEntries(res.body.accounts.map((a: { id: string; balanceMinor: number }) => [a.id, a.balanceMinor]));
}

describe('accounts', () => {
  it('creates accounts and starts with the opening balance', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP', openingBalanceMinor: 100000 });
    const card = await createAccount({ name: 'Visa', type: 'card', currency: 'EGP', openingBalanceMinor: -200000 });
    expect(await balances()).toEqual({ [cash.id]: 100000, [card.id]: -200000 });
  });

  it('validates input', async () => {
    const res = await request(app).post('/accounts').set(auth).send({ name: '', type: 'piggy', currency: 'XXX' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses to delete an account with history, but archiving hides it', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    await addTx({ type: 'income', accountId: cash.id, amountMinor: 500, categoryId: 'other_income' });

    const del = await request(app).delete(`/accounts/${cash.id}`).set(auth);
    expect(del.status).toBe(409);
    expect(del.body.error.code).toBe('ACCOUNT_HAS_TRANSACTIONS');

    await request(app).patch(`/accounts/${cash.id}`).set(auth).send({ isArchived: true }).expect(200);
    expect(await balances()).toEqual({});
    const blocked = await addTx({ type: 'income', accountId: cash.id, amountMinor: 500, categoryId: 'salary' }, 409);
    expect(blocked.error.code).toBe('ACCOUNT_ARCHIVED');
  });

  it('deletes an empty account', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    await request(app).delete(`/accounts/${cash.id}`).set(auth).expect(204);
    await request(app).get(`/accounts/${cash.id}`).set(auth).expect(404);
  });
});

describe('expenses and income', () => {
  it('moves the balance and stores the EGP amount', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP', openingBalanceMinor: 100000 });
    const { transaction } = await addTx({
      type: 'expense',
      accountId: cash.id,
      amountMinor: 15000,
      categoryId: 'food',
      merchant: 'Seoudi',
    });
    expect(transaction).toMatchObject({ amountMinor: 15000, currency: 'EGP', baseAmountMinor: 15000, fxRateToBase: '1' });
    await addTx({ type: 'income', accountId: cash.id, amountMinor: 2000000, categoryId: 'salary' });
    expect(await balances()).toEqual({ [cash.id]: 100000 - 15000 + 2000000 });
  });

  it('rejects a category of the wrong kind or a zero amount', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    const wrongKind = await addTx({ type: 'expense', accountId: cash.id, amountMinor: 100, categoryId: 'salary' }, 400);
    expect(wrongKind.error.code).toBe('INVALID_CATEGORY');
    await addTx({ type: 'income', accountId: cash.id, amountMinor: 100, categoryId: 'food' }, 400);
    await addTx({ type: 'expense', accountId: cash.id, amountMinor: 0, categoryId: 'food' }, 400);
    await addTx({ type: 'expense', accountId: cash.id, amountMinor: -50, categoryId: 'food' }, 400);
    await addTx({ type: 'expense', accountId: cash.id, amountMinor: 1.5, categoryId: 'food' }, 400);
  });

  it('needs an exchange rate for a foreign-currency expense and converts exactly', async () => {
    const usd = await createAccount({ name: 'Dollar account', type: 'bank', currency: 'USD', openingBalanceMinor: 10000 });
    const missing = await addTx({ type: 'expense', accountId: usd.id, amountMinor: 2000, categoryId: 'subscriptions' }, 400);
    expect(missing.error.code).toBe('FX_RATE_REQUIRED');

    const { transaction } = await addTx({
      type: 'expense',
      accountId: usd.id,
      amountMinor: 2000,
      categoryId: 'subscriptions',
      fxRateToBase: '50.25',
    });
    expect(transaction).toMatchObject({ currency: 'USD', baseAmountMinor: 100500, fxRateToBase: '50.25' });
    expect(await balances()).toEqual({ [usd.id]: 8000 });
  });
});

describe('transfers', () => {
  it('moves money between own accounts without being spending', async () => {
    const bank = await createAccount({ name: 'NBE', type: 'bank', currency: 'EGP', openingBalanceMinor: 500000 });
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    const { transaction } = await addTx({ type: 'transfer', accountId: bank.id, toAccountId: cash.id, amountMinor: 200000 });
    expect(transaction).toMatchObject({ toAmountMinor: 200000, baseAmountMinor: null, categoryId: null });
    expect(await balances()).toEqual({ [bank.id]: 300000, [cash.id]: 200000 });
  });

  it('paying the credit card is a transfer that reduces the debt', async () => {
    const bank = await createAccount({ name: 'CIB', type: 'bank', currency: 'EGP', openingBalanceMinor: 500000 });
    const card = await createAccount({ name: 'Visa', type: 'card', currency: 'EGP', openingBalanceMinor: -300000 });
    await addTx({ type: 'transfer', accountId: bank.id, toAccountId: card.id, amountMinor: 300000 });
    expect(await balances()).toEqual({ [bank.id]: 200000, [card.id]: 0 });
  });

  it('cross-currency transfers need the amount that arrived', async () => {
    const usd = await createAccount({ name: 'USD', type: 'bank', currency: 'USD', openingBalanceMinor: 10000 });
    const egp = await createAccount({ name: 'EGP', type: 'bank', currency: 'EGP' });
    const missing = await addTx({ type: 'transfer', accountId: usd.id, toAccountId: egp.id, amountMinor: 10000 }, 400);
    expect(missing.error.code).toBe('TO_AMOUNT_REQUIRED');
    await addTx({ type: 'transfer', accountId: usd.id, toAccountId: egp.id, amountMinor: 10000, toAmountMinor: 502000 });
    expect(await balances()).toEqual({ [usd.id]: 0, [egp.id]: 502000 });
  });

  it('rejects the same account, or a different arriving amount in the same currency', async () => {
    const a = await createAccount({ name: 'A', type: 'bank', currency: 'EGP' });
    const b = await createAccount({ name: 'B', type: 'cash', currency: 'EGP' });
    expect((await addTx({ type: 'transfer', accountId: a.id, toAccountId: a.id, amountMinor: 100 }, 400)).error.code).toBe(
      'SAME_ACCOUNT',
    );
    const mismatch = await addTx(
      { type: 'transfer', accountId: a.id, toAccountId: b.id, amountMinor: 100, toAmountMinor: 90 },
      400,
    );
    expect(mismatch.error.code).toBe('AMOUNT_MISMATCH');
  });
});

describe('refunds', () => {
  it('gives money back, up to the original amount', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP', openingBalanceMinor: 100000 });
    const { transaction: shirt } = await addTx({ type: 'expense', accountId: cash.id, amountMinor: 50000, categoryId: 'shopping' });

    const { transaction: refund } = await addTx({ type: 'refund', accountId: cash.id, amountMinor: 30000, refundOfId: shirt.id });
    expect(refund).toMatchObject({ categoryId: 'shopping', baseAmountMinor: 30000, refundOfId: shirt.id });
    expect(await balances()).toEqual({ [cash.id]: 100000 - 50000 + 30000 });

    const tooMuch = await addTx({ type: 'refund', accountId: cash.id, amountMinor: 20001, refundOfId: shirt.id }, 400);
    expect(tooMuch.error.code).toBe('REFUND_TOO_LARGE');
    await addTx({ type: 'refund', accountId: cash.id, amountMinor: 20000, refundOfId: shirt.id });
  });

  it('protects an expense that has refunds', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    const { transaction: shirt } = await addTx({ type: 'expense', accountId: cash.id, amountMinor: 50000, categoryId: 'shopping' });
    await addTx({ type: 'refund', accountId: cash.id, amountMinor: 30000, refundOfId: shirt.id });

    const del = await request(app).delete(`/transactions/${shirt.id}`).set(auth);
    expect(del.status).toBe(409);
    const shrink = await request(app)
      .put(`/transactions/${shirt.id}`)
      .set(auth)
      .send({ type: 'expense', accountId: cash.id, amountMinor: 20000, categoryId: 'shopping', occurredAt: NOW });
    expect(shrink.status).toBe(409);
  });

  it('must go to an account in the same currency, and only for expenses', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    const usd = await createAccount({ name: 'USD', type: 'bank', currency: 'USD' });
    const { transaction: income } = await addTx({ type: 'income', accountId: cash.id, amountMinor: 500, categoryId: 'salary' });
    const { transaction: food } = await addTx({ type: 'expense', accountId: cash.id, amountMinor: 500, categoryId: 'food' });
    expect((await addTx({ type: 'refund', accountId: cash.id, amountMinor: 100, refundOfId: income.id }, 400)).error.code).toBe(
      'INVALID_REFUND',
    );
    expect((await addTx({ type: 'refund', accountId: usd.id, amountMinor: 100, refundOfId: food.id }, 400)).error.code).toBe(
      'CURRENCY_MISMATCH',
    );
  });
});

describe('editing and deleting', () => {
  it('replaces a transaction and the balance follows', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP', openingBalanceMinor: 100000 });
    const bank = await createAccount({ name: 'NBE', type: 'bank', currency: 'EGP' });
    const { transaction } = await addTx({ type: 'expense', accountId: cash.id, amountMinor: 10000, categoryId: 'food' });

    const res = await request(app)
      .put(`/transactions/${transaction.id}`)
      .set(auth)
      .send({ type: 'transfer', accountId: cash.id, toAccountId: bank.id, amountMinor: 40000, occurredAt: NOW });
    expect(res.status).toBe(200);
    expect(res.body.transaction).toMatchObject({ type: 'transfer', categoryId: null, baseAmountMinor: null });
    expect(await balances()).toEqual({ [cash.id]: 60000, [bank.id]: 40000 });

    await request(app).delete(`/transactions/${transaction.id}`).set(auth).expect(204);
    expect(await balances()).toEqual({ [cash.id]: 100000, [bank.id]: 0 });
  });
});

describe('listing', () => {
  it('pages newest first with a cursor and filters by account', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    const bank = await createAccount({ name: 'NBE', type: 'bank', currency: 'EGP' });
    for (const day of ['01', '02', '03']) {
      await addTx({ type: 'income', accountId: cash.id, amountMinor: 100, categoryId: 'salary', occurredAt: `2026-12-${day}T09:00:00Z` });
    }
    await addTx({ type: 'transfer', accountId: bank.id, toAccountId: cash.id, amountMinor: 50, occurredAt: '2026-11-30T09:00:00Z' });

    const first = await request(app).get('/transactions?limit=2').set(auth);
    expect(first.body.items.map((t: { occurredAt: string }) => t.occurredAt.slice(8, 10))).toEqual(['03', '02']);
    const second = await request(app).get(`/transactions?limit=2&cursor=${first.body.nextCursor}`).set(auth);
    expect(second.body.items.map((t: { occurredAt: string }) => t.occurredAt.slice(8, 10))).toEqual(['01', '30']);
    expect(second.body.nextCursor).toBeNull();

    const bankOnly = await request(app).get(`/transactions?accountId=${bank.id}`).set(auth);
    expect(bankOnly.body.items).toHaveLength(1);
    const dec = await request(app).get('/transactions?from=2026-12-02T00:00:00Z&to=2026-12-03T00:00:00Z').set(auth);
    expect(dec.body.items).toHaveLength(1);
  });
});

describe('net worth', () => {
  it('adds everything in EGP, counts card debt as negative, and reports missing rates', async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP', openingBalanceMinor: 100000 });
    await createAccount({ name: 'Visa', type: 'card', currency: 'EGP', openingBalanceMinor: -30000 });
    const usd = await createAccount({ name: 'USD', type: 'bank', currency: 'USD', openingBalanceMinor: 10000 });
    await createAccount({ name: 'Riyal', type: 'cash', currency: 'SAR', openingBalanceMinor: 5000 });

    let res = await request(app).get('/net-worth').set(auth);
    expect(res.body.netWorth).toMatchObject({ baseCurrency: 'EGP', totalMinor: 70000 });
    expect(res.body.netWorth.missingRates.sort()).toEqual(['SAR', 'USD']);

    await request(app).post('/fx-rates').set(auth).send({ base: 'USD', quote: 'EGP', rate: '50', date: '2026-12-20' }).expect(201);
    await request(app).post('/fx-rates').set(auth).send({ base: 'USD', quote: 'EGP', rate: '51', date: '2026-12-21' }).expect(201);
    res = await request(app).get('/net-worth').set(auth);
    // latest rate (51): 100 USD = 5100 EGP
    expect(res.body.netWorth.totalMinor).toBe(70000 + 510000);
    expect(res.body.netWorth.missingRates).toEqual(['SAR']);
    expect(res.body.netWorth.accounts.find((a: { id: string }) => a.id === usd.id).baseMinor).toBe(510000);
    expect(res.body.netWorth.accounts.find((a: { id: string }) => a.id === cash.id).baseMinor).toBe(100000);
  });
});

describe('privacy between users', () => {
  it("never shows or uses another user's accounts or transactions", async () => {
    const cash = await createAccount({ name: 'Wallet', type: 'cash', currency: 'EGP' });
    const { transaction } = await addTx({ type: 'income', accountId: cash.id, amountMinor: 500, categoryId: 'salary' });

    const other = await signUp(app, 'mona@example.com');
    await request(app).get(`/accounts/${cash.id}`).set(other).expect(404);
    await request(app).get(`/transactions/${transaction.id}`).set(other).expect(404);
    await request(app).delete(`/transactions/${transaction.id}`).set(other).expect(404);
    const steal = await request(app)
      .post('/transactions')
      .set(other)
      .send({ type: 'expense', accountId: cash.id, amountMinor: 100, categoryId: 'food', occurredAt: NOW });
    expect(steal.status).toBe(404);
    expect((await request(app).get('/transactions').set(other)).body.items).toEqual([]);
  });
});
