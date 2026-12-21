import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers, signUp } from './helpers';

/** The fixed "now" for these tests: 10 Jan 2027, 2 pm in Cairo. */
let now = new Date('2027-01-10T14:00:00+02:00');
const app = buildApp(null, () => now);
const E = (egp: number) => egp * 100;
let auth: Record<string, string>;

beforeEach(async () => {
  now = new Date('2027-01-10T14:00:00+02:00');
  await resetUsers();
  auth = await signUp(app);
});
afterAll(() => prisma.$disconnect());

async function post(path: string, body: Record<string, unknown>, expected = 201) {
  const res = await request(app).post(path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}
async function dashboard() {
  const res = await request(app).get('/dashboard').set(auth);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.dashboard;
}

const salary = { name: 'Salary', type: 'salary', amountMinor: E(25000), currency: 'EGP', payDay: 25 };

describe('plan', () => {
  it('creates, lists, replaces and deletes each part', async () => {
    const income = (await post('/income-sources', salary)).item;
    expect(income).toMatchObject({ ...salary, isVariable: false, paidEarlyOnWeekend: false });

    const bill = (
      await post('/bills', {
        name: 'Rent',
        templateId: 'rent',
        categoryId: 'housing',
        amountMinor: E(8000),
        frequency: 'monthly',
        dueDay: 1,
      })
    ).item;
    await post('/debts', { name: 'valU', kind: 'bnpl', instalmentMinor: E(2500), remainingMinor: E(30000), dueDay: 20, endDate: '2027-12-20' });
    await post('/gameyas', { name: 'Family', membersCount: 10, monthlyMinor: E(3000), startMonth: '2026-06', myTurnMonth: '2027-02' });
    await post('/goals', { type: 'emergency', name: 'Emergency fund', targetMinor: E(60000), autoSaveMinor: E(2000) });

    const plan = (await request(app).get('/plan').set(auth)).body.plan;
    expect(plan.incomes).toHaveLength(1);
    expect(plan.debts[0]).toMatchObject({ endDate: '2027-12-20', lender: null });
    expect(plan.gameyas[0]).toMatchObject({ startMonth: '2026-06', myTurnMonth: '2027-02' });
    expect(plan.goals[0]).toMatchObject({ autoSaveMinor: E(2000), targetDate: null, isActive: true });

    const replaced = await request(app)
      .put(`/income-sources/${income.id}`)
      .set(auth)
      .send({ ...salary, amountMinor: E(30000) });
    expect(replaced.body.item.amountMinor).toBe(E(30000));

    await request(app).delete(`/bills/${bill.id}`).set(auth).expect(204);
    expect((await request(app).get('/bills').set(auth)).body.bills).toEqual([]);
  });

  it('validates input', async () => {
    const bad = await post('/income-sources', { ...salary, payDay: 32 }, 400);
    expect(bad.error.code).toBe('VALIDATION_ERROR');
    const category = await post('/bills', { name: 'X', categoryId: 'salary', amountMinor: 100, frequency: 'monthly', dueDay: 1 }, 400);
    expect(category.error.code).toBe('INVALID_CATEGORY');
    const turn = await post('/gameyas', { name: 'G', membersCount: 3, monthlyMinor: 100, startMonth: '2027-01', myTurnMonth: '2027-05' }, 400);
    expect(turn.error.code).toBe('VALIDATION_ERROR');
  });

  it("keeps each user's plan private", async () => {
    const income = (await post('/income-sources', salary)).item;
    const other = await signUp(app, 'mona@example.com');
    expect((await request(app).get('/income-sources').set(other)).body.incomes).toEqual([]);
    await request(app).delete(`/income-sources/${income.id}`).set(other).expect(404);
    await request(app).put(`/income-sources/${income.id}`).set(other).send(salary).expect(404);
  });
});

describe('onboarding', () => {
  it('starts not onboarded; finishing creates a Cash account and records the starting balance', async () => {
    const me = (await request(app).get('/me').set(auth)).body.user;
    expect(me.onboardedAt).toBeNull();

    const res = await request(app).post('/onboarding/complete').set(auth).send({ cashBalanceMinor: E(5000) });
    expect(res.status).toBe(200);
    expect(res.body.user.onboardedAt).toBe(now.toISOString());

    const accounts = (await request(app).get('/accounts').set(auth)).body.accounts;
    expect(accounts).toMatchObject([{ name: 'Cash', type: 'cash', balanceMinor: E(5000) }]);
    const user = await prisma.user.findFirstOrThrow();
    expect(user.startingBalanceMinor).toBe(BigInt(E(5000)));
  });

  it('uses existing accounts (bank + cash + wallet; not cards) and does not run twice', async () => {
    await post('/accounts', { name: 'NBE', type: 'bank', currency: 'EGP', openingBalanceMinor: E(7000) });
    await post('/accounts', { name: 'Visa', type: 'card', currency: 'EGP', openingBalanceMinor: E(-2000) });
    await request(app).post('/onboarding/complete').set(auth).send({ cashBalanceMinor: E(999) }).expect(200);
    const accounts = (await request(app).get('/accounts').set(auth)).body.accounts;
    expect(accounts).toHaveLength(2);
    expect((await prisma.user.findFirstOrThrow()).startingBalanceMinor).toBe(BigInt(E(7000)));

    const first = (await request(app).get('/me').set(auth)).body.user.onboardedAt;
    now = new Date('2027-01-11T10:00:00+02:00');
    await request(app).post('/onboarding/complete').set(auth).send({}).expect(200);
    expect((await request(app).get('/me').set(auth)).body.user.onboardedAt).toBe(first);
  });

  it('PATCH /me sets the daily floor', async () => {
    const res = await request(app).patch('/me').set(auth).send({ safeToSpendFloorMinor: E(150) });
    expect(res.body.user.safeToSpendFloorMinor).toBe(E(150));
    const cleared = await request(app).patch('/me').set(auth).send({ safeToSpendFloorMinor: null });
    expect(cleared.body.user.safeToSpendFloorMinor).toBeNull();
  });
});

describe('dashboard', () => {
  /** Ahmed from the plan: 9,000 allowance, 15 days left on 10 Jan → 600 a day. */
  async function setUpAhmed() {
    const bank = (await post('/accounts', { name: 'NBE', type: 'bank', currency: 'EGP', openingBalanceMinor: E(20000) })).account;
    await post('/income-sources', salary);
    await post('/bills', { name: 'Rent', categoryId: 'housing', amountMinor: E(8000), frequency: 'monthly', dueDay: 1 });
    await post('/bills', { name: 'Internet', categoryId: 'telecom', amountMinor: E(500), frequency: 'monthly', dueDay: 15 });
    await post('/debts', { name: 'valU', kind: 'bnpl', instalmentMinor: E(2500), remainingMinor: E(30000), dueDay: 20 });
    await post('/gameyas', { name: 'Family', membersCount: 10, monthlyMinor: E(3000), startMonth: '2026-06', myTurnMonth: '2027-02' });
    await post('/goals', { type: 'emergency', name: 'Emergency fund', targetMinor: E(60000), autoSaveMinor: E(2000) });
    // Joined before this cycle, and the salary was recorded on pay day.
    await prisma.user.updateMany({ data: { onboardedAt: new Date('2026-11-01T10:00:00+02:00'), startingBalanceMinor: BigInt(E(20000)) } });
    await post('/transactions', { type: 'income', accountId: bank.id, amountMinor: E(25000), categoryId: 'salary', occurredAt: '2026-12-25T09:00:00+02:00' });
    return bank as { id: string };
  }

  it('empty plan: runway mode from the money you have', async () => {
    await post('/accounts', { name: 'Cash', type: 'cash', currency: 'EGP', openingBalanceMinor: E(2200) });
    const d = await dashboard();
    expect(d.planEmpty).toBe(true);
    expect(d.today).toBe('2027-01-10');
    expect(d.safeToSpend.mode).toBe('runway');
    expect(d.safeToSpend.daysLeft).toBe(22); // until 1 Feb
    expect(d.safeToSpend.dailyMinor).toBe(E(100));
  });

  it("Ahmed: 600 a day; everyday spending counts, bills and transfers don't", async () => {
    const bank = await setUpAhmed();
    let d = await dashboard();
    expect(d.planEmpty).toBe(false);
    expect(d.safeToSpend).toMatchObject({ mode: 'salary', cycleStart: '2026-12-25', cycleEnd: '2027-01-25', daysLeft: 15 });
    expect(d.safeToSpend.allowanceMinor).toBe(E(9000));
    expect(d.safeToSpend.dailyMinor).toBe(E(600));

    const cash = (await post('/accounts', { name: 'Cash', type: 'cash', currency: 'EGP' })).account;
    // Everyday spending: earlier this cycle and today.
    const food = (await post('/transactions', { type: 'expense', accountId: bank.id, amountMinor: E(1500), categoryId: 'food', occurredAt: '2027-01-05T13:00:00+02:00' })).transaction;
    await post('/transactions', { type: 'expense', accountId: bank.id, amountMinor: E(100), categoryId: 'eating_out', occurredAt: '2027-01-10T09:00:00+02:00' });
    // Not everyday spending: rent (a bill), a transfer, and spending from last cycle.
    await post('/transactions', { type: 'expense', accountId: bank.id, amountMinor: E(8000), categoryId: 'housing', occurredAt: '2027-01-01T10:00:00+02:00' });
    await post('/transactions', { type: 'transfer', accountId: bank.id, toAccountId: cash.id, amountMinor: E(1000), occurredAt: '2027-01-06T10:00:00+02:00' });
    await post('/transactions', { type: 'expense', accountId: bank.id, amountMinor: E(700), categoryId: 'food', occurredAt: '2026-12-24T10:00:00+02:00' });
    // A refund on the food expense gives 300 back.
    await post('/transactions', { type: 'refund', refundOfId: food.id, accountId: bank.id, amountMinor: E(300), occurredAt: '2027-01-07T10:00:00+02:00' });

    d = await dashboard();
    expect(d.safeToSpend.spentBeforeTodayMinor).toBe(E(1200));
    expect(d.safeToSpend.spentTodayMinor).toBe(E(100));
    expect(d.safeToSpend.dailyMinor).toBe(E(520)); // (9,000 − 1,200) ÷ 15
    expect(d.safeToSpend.leftTodayMinor).toBe(E(420));
  });

  it('uses the Cairo date: 11 pm UTC on the 9th is already the 10th in Egypt', async () => {
    const bank = await setUpAhmed();
    await post('/transactions', { type: 'expense', accountId: bank.id, amountMinor: E(100), categoryId: 'food', occurredAt: '2027-01-09T23:30:00Z' });
    const d = await dashboard();
    expect(d.safeToSpend.spentTodayMinor).toBe(E(100));
  });

  it('salary late after pay day until the income is recorded', async () => {
    const bank = await setUpAhmed();
    now = new Date('2027-01-26T10:00:00+02:00');
    let d = await dashboard();
    expect(d.safeToSpend.salaryLate).toBe(true);
    expect(d.safeToSpend.daysLeft).toBe(1);

    await post('/transactions', { type: 'income', accountId: bank.id, amountMinor: E(25000), categoryId: 'salary', occurredAt: '2027-01-25T09:00:00+02:00' });
    d = await dashboard();
    expect(d.safeToSpend.salaryLate).toBe(false);
    expect(d.safeToSpend.cycleStart).toBe('2027-01-25');
  });

  it('foreign income is converted with the latest rate, or reported as missing', async () => {
    await post('/income-sources', { name: 'Upwork', type: 'freelance', amountMinor: 50000, currency: 'USD', isVariable: true });
    let d = await dashboard();
    expect(d.safeToSpend.missingRates).toEqual(['USD']);
    expect(d.safeToSpend.incomeMinor).toBe(0);

    await post('/fx-rates', { base: 'USD', quote: 'EGP', rate: '50', date: '2027-01-01' });
    d = await dashboard();
    expect(d.safeToSpend.missingRates).toEqual([]);
    expect(d.safeToSpend.incomeMinor).toBe(E(25000));
  });
});
