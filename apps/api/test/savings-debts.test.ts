import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers, signUp } from './helpers';

/** The fixed "now": 10 Jan 2027, 2 pm in Cairo. */
const now = new Date('2027-01-10T14:00:00+02:00');
const app = buildApp(null, () => now);
const E = (egp: number) => egp * 100;
let auth: Record<string, string>;
let cashId: string;

beforeEach(async () => {
  await resetUsers();
  auth = await signUp(app);
  cashId = (
    await request(app).post('/accounts').set(auth).send({ name: 'Cash', type: 'cash', currency: 'EGP', openingBalanceMinor: E(50_000) })
  ).body.account.id;
});
afterAll(() => prisma.$disconnect());

async function call(method: 'get' | 'post' | 'put' | 'delete' | 'patch', path: string, body?: object, expected = 200) {
  const res = await request(app)[method](path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}
const car = { type: 'car', name: 'Car', targetMinor: E(300_000), targetDate: '2028-12-01', autoSaveMinor: E(5000) };
const eid = { name: 'Eid clothes', preset: 'eid', amountMinor: E(3000), dueDate: '2027-03-20' };

describe('goals and sinking funds', () => {
  it('adds and takes out money, and shows progress and reserves', async () => {
    const goal = (await call('post', '/goals', car, 201)).item;
    const fund = (await call('post', '/sinking-funds', eid, 201)).item;
    expect(fund).toMatchObject({ ...eid, repeatsYearly: true, isActive: true });

    await call('post', `/goals/${goal.id}/contributions`, { amountMinor: E(70_000), note: 'Bonus' }, 201);
    await call('post', `/goals/${goal.id}/contributions`, { amountMinor: E(-10_000) }, 201);
    const tooMuch = await call('post', `/goals/${goal.id}/contributions`, { amountMinor: E(-70_000) }, 400);
    expect(tooMuch.error.code).toBe('NOT_ENOUGH_SAVED');
    await call('post', `/sinking-funds/${fund.id}/contributions`, { amountMinor: E(1000) }, 201);

    const s = (await call('get', '/savings')).savings;
    expect(s.goals[0].progress).toMatchObject({ savedMinor: E(60_000), percent: 20, monthsLeft: 23, onTrack: false });
    expect(s.goals[0].inflation).toBeNull(); // no rate chosen yet
    expect(s.funds[0].status).toMatchObject({ dueDate: '2027-03-20', savedMinor: E(1000), monthsLeft: 2, reserveMinor: E(1000) });
    expect(s.totalSavedMinor).toBe(E(61_000));
    expect(s.monthlyMinor).toBe(E(6000)); // car 5,000 + Eid 1,000

    const entries = (await call('get', `/goals/${goal.id}/entries`)).entries;
    expect(entries.map((e: { amountMinor: number }) => e.amountMinor).sort()).toEqual([E(-10_000), E(70_000)].sort());
    await call('delete', `/contributions/${entries[0].id}`, undefined, 204);

    // The plan and the daily amount know about the fund.
    expect((await call('get', '/plan')).plan.sinkingFunds).toHaveLength(1);
    expect((await call('get', '/dashboard')).dashboard.safeToSpend.commitments).toMatchObject({ goalsMinor: 0, fundsMinor: 0 });
    // (first cycle: reserves start next cycle, like goals)
  });

  it('reserves funds in a full cycle', async () => {
    await call('post', '/income-sources', { name: 'Salary', type: 'salary', amountMinor: E(25_000), currency: 'EGP', payDay: 1 }, 201);
    await call('post', '/sinking-funds', eid, 201);
    const user = await prisma.user.findFirstOrThrow();
    await prisma.user.update({ where: { id: user.id }, data: { onboardedAt: new Date('2026-11-01T10:00:00Z'), startingBalanceMinor: BigInt(E(50_000)) } });
    await call('post', '/transactions', { type: 'income', accountId: cashId, amountMinor: E(25_000), categoryId: 'salary', occurredAt: '2027-01-01T09:00:00+02:00' }, 201);
    const sts = (await call('get', '/dashboard')).dashboard.safeToSpend;
    expect(sts.mode).toBe('salary');
    expect(sts.commitments.fundsMinor).toBe(Math.ceil(E(3000) / 2));
  });

  it('an expense paid from a fund lowers the fund, not today’s amount; its refund goes back', async () => {
    const fund = (await call('post', '/sinking-funds', eid, 201)).item;
    await call('post', `/sinking-funds/${fund.id}/contributions`, { amountMinor: E(3000) }, 201);
    const before = (await call('get', '/dashboard')).dashboard.safeToSpend;

    const clothes = (
      await call('post', '/transactions', {
        type: 'expense',
        accountId: cashId,
        amountMinor: E(2800),
        categoryId: 'shopping',
        occurredAt: '2027-01-10T12:00:00+02:00',
        paidFrom: { kind: 'fund', id: fund.id },
      }, 201)
    ).transaction;
    expect(clothes.paidFrom).toEqual({ kind: 'fund', id: fund.id });
    const after = (await call('get', '/dashboard')).dashboard.safeToSpend;
    expect(after.spentTodayMinor).toBe(before.spentTodayMinor);

    let status = (await call('get', '/savings')).savings.funds[0].status;
    expect(status.savedMinor).toBe(E(200));
    await call('post', '/transactions', { type: 'refund', accountId: cashId, amountMinor: E(800), refundOfId: clothes.id, occurredAt: '2027-01-10T13:00:00+02:00' }, 201);
    status = (await call('get', '/savings')).savings.funds[0].status;
    expect(status.savedMinor).toBe(E(1000));
    const entries = (await call('get', `/sinking-funds/${fund.id}/entries`)).entries;
    expect(entries.map((e: { kind: string }) => e.kind)).toEqual(['contribution', 'refund', 'expense']); // newest first (the contribution was at 2 pm)

    // Someone else's fund can't be used.
    const other = await signUp(app, 'mona@example.com');
    const res = await request(app).post(`/sinking-funds/${fund.id}/contributions`).set(other).send({ amountMinor: 100 });
    expect(res.status).toBe(404);
  });

  it('shows the inflation view once a rate is set', async () => {
    const goal = (await call('post', '/goals', car, 201)).item;
    await prisma.savingsContribution.create({
      data: {
        userId: (await prisma.user.findFirstOrThrow()).id,
        goalId: goal.id,
        amountMinor: BigInt(E(50_000)),
        occurredAt: new Date('2026-01-10T12:00:00+02:00'),
      },
    });
    const me = (await call('patch', '/me', { inflationRateBps: 1200 })).user;
    expect(me.inflationRateBps).toBe(1200);
    const g = (await call('get', '/savings')).savings.goals[0];
    expect(g.inflation.targetThenMinor).toBeGreaterThan(E(300_000));
    expect(g.inflation.savedTodayValueMinor).toBeLessThan(E(50_000));
    expect(g.inflation.lostMinor).toBe(E(50_000) - g.inflation.savedTodayValueMinor);
    await call('patch', '/me', { inflationRateBps: 30_000 }, 400);
  });
});

describe('debt payments', () => {
  const valu = { name: 'valU', kind: 'bnpl', instalmentMinor: E(2500), remainingMinor: E(30_000), dueDay: 20 };

  it('lowers what is left, can record the expense, and can be undone', async () => {
    const debt = (await call('post', '/debts', { ...valu, interestRateBps: 0 }, 201)).item;
    expect(debt.interestRateBps).toBe(0);

    const plain = await call('post', `/debts/${debt.id}/payments`, { amountMinor: E(2500) }, 201);
    expect(plain.remainingMinor).toBe(E(27_500));
    const paid = await call('post', `/debts/${debt.id}/payments`, { amountMinor: E(5000), accountId: cashId }, 201);
    expect(paid.remainingMinor).toBe(E(22_500));
    expect(paid.payment.transactionId).not.toBeNull();

    const expense = (await call('get', `/transactions/${paid.payment.transactionId}`)).transaction;
    expect(expense).toMatchObject({ type: 'expense', amountMinor: E(5000), categoryId: 'installments', merchant: 'valU' });
    // The expense belongs to the payment: undo it from the debt instead.
    expect((await call('delete', `/transactions/${expense.id}`, undefined, 409)).error.code).toBe('DEBT_PAYMENT');

    const tooMuch = await call('post', `/debts/${debt.id}/payments`, { amountMinor: E(30_000) }, 400);
    expect(tooMuch.error.code).toBe('PAYMENT_TOO_LARGE');

    expect((await call('get', `/debts/${debt.id}/payments`)).payments).toHaveLength(2);
    await call('delete', `/debt-payments/${paid.payment.id}`, undefined, 204);
    expect((await call('get', '/debts')).debts[0].remainingMinor).toBe(E(27_500));
    await call('get', `/transactions/${expense.id}`, undefined, 404);
  });

  it('a credit card payment from an account must be a transfer', async () => {
    const card = (await call('post', '/debts', { ...valu, name: 'CIB card', kind: 'credit_card', interestRateBps: 3000 }, 201)).item;
    const res = await call('post', `/debts/${card.id}/payments`, { amountMinor: E(1000), accountId: cashId }, 400);
    expect(res.error.code).toBe('CARD_PAYMENT_IS_TRANSFER');
  });
});
