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
  const account = await request(app)
    .post('/accounts')
    .set(auth)
    .send({ name: 'Cash', type: 'cash', currency: 'EGP', openingBalanceMinor: E(50000) });
  cashId = account.body.account.id;
});
afterAll(() => prisma.$disconnect());

async function spend(egp: number, categoryId: string, occurredAt: string, merchant?: string) {
  const res = await request(app)
    .post('/transactions')
    .set(auth)
    .send({ type: 'expense', accountId: cashId, amountMinor: E(egp), categoryId, occurredAt, merchant });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as { transaction: { id: string }; alerts: unknown[] };
}

describe('spending analytics', () => {
  it('totals a month by category and by day, in Egypt time, net of refunds', async () => {
    await spend(300, 'food', '2027-01-02T10:00:00+02:00');
    const shirt = await spend(1000, 'shopping', '2027-01-05T10:00:00+02:00');
    await spend(8000, 'housing', '2027-01-01T09:00:00+02:00'); // rent counts as spending too
    // 11:30 pm on 31 Dec in UTC = 1:30 am on 1 Jan in Cairo → January.
    await spend(50, 'food', '2026-12-31T23:30:00Z');
    await spend(400, 'food', '2026-12-08T12:00:00+02:00'); // last month, inside 1–10
    await spend(600, 'food', '2026-12-20T12:00:00+02:00'); // last month, after the 10th
    await request(app)
      .post('/transactions')
      .set(auth)
      .send({ type: 'refund', accountId: cashId, amountMinor: E(200), refundOfId: shirt.transaction.id, occurredAt: '2027-01-06T10:00:00+02:00' })
      .expect(201);
    await request(app)
      .post('/transactions')
      .set(auth)
      .send({ type: 'income', accountId: cashId, amountMinor: E(20000), categoryId: 'salary', occurredAt: '2027-01-01T08:00:00+02:00' })
      .expect(201);

    const res = await request(app).get('/analytics/spending?month=2027-01').set(auth).expect(200);
    const a = res.body.analytics;
    expect(a.totalMinor).toBe(E(300 + 800 + 8000 + 50));
    expect(a.previousTotalMinor).toBe(E(1000));
    expect(a.previousSameDaysMinor).toBe(E(400)); // only 1–10 Dec, to compare fairly with 1–10 Jan
    expect(a.incomeMinor).toBe(E(20000));
    expect(a.byCategory).toEqual([
      { categoryId: 'housing', totalMinor: E(8000), count: 1 },
      { categoryId: 'shopping', totalMinor: E(800), count: 1 },
      { categoryId: 'food', totalMinor: E(350), count: 2 },
    ]);
    expect(a.daily).toHaveLength(31);
    expect(a.daily[0]).toEqual({ date: '2027-01-01', totalMinor: E(8050) });
    expect(a.daily[5]).toEqual({ date: '2027-01-06', totalMinor: E(-200) });

    // Default month = this month in Cairo; a bad month is refused.
    expect((await request(app).get('/analytics/spending').set(auth)).body.analytics.month).toBe('2027-01');
    await request(app).get('/analytics/spending?month=2027-13').set(auth).expect(400);
  });
});

describe('budgets', () => {
  const budget = { totalLimitMinor: E(10000), categoryLimits: [{ categoryId: 'food', limitMinor: E(1000) }] };

  it('starts empty, saves this month, and shows progress', async () => {
    const empty = (await request(app).get('/budgets/current').set(auth)).body.budget;
    expect(empty).toMatchObject({ month: '2027-01', isEmpty: true, total: null, categories: [] });

    await spend(850, 'food', '2027-01-03T10:00:00+02:00');
    const saved = (await request(app).put('/budgets/current').set(auth).send(budget).expect(200)).body.budget;
    expect(saved).toMatchObject({
      isEmpty: false,
      inherited: false,
      notify80: true,
      totalSpentMinor: E(850),
      total: { limitMinor: E(10000), spentMinor: E(850), percent: 8, status: 'ok' },
      categories: [{ categoryId: 'food', limitMinor: E(1000), spentMinor: E(850), percent: 85, status: 'warning' }],
    });

    await request(app)
      .put('/budgets/current')
      .set(auth)
      .send({ categoryLimits: [{ categoryId: 'salary', limitMinor: 100 }] })
      .expect(400);
  });

  it('carries last month’s budget into a new month', async () => {
    const user = await prisma.user.findFirstOrThrow();
    await prisma.budget.create({
      data: { userId: user.id, month: '2026-11', totalLimitMinor: BigInt(E(9000)) },
    });
    const b = (await request(app).get('/budgets/current').set(auth)).body.budget;
    expect(b).toMatchObject({ month: '2027-01', inherited: true, total: { limitMinor: E(9000) } });
  });

  it('alerts once when an expense crosses 80%, and again when it passes the limit', async () => {
    await request(app).put('/budgets/current').set(auth).send(budget).expect(200);
    expect((await spend(700, 'food', '2027-01-04T10:00:00+02:00')).alerts).toEqual([]);
    expect((await spend(150, 'food', '2027-01-05T10:00:00+02:00')).alerts).toEqual([
      { categoryId: 'food', level: 'warning', percent: 85, limitMinor: E(1000) },
    ]);
    expect((await spend(50, 'food', '2027-01-06T10:00:00+02:00')).alerts).toEqual([]);
    expect((await spend(200, 'food', '2027-01-07T10:00:00+02:00')).alerts).toEqual([
      { categoryId: 'food', level: 'over', percent: 110, limitMinor: E(1000) },
    ]);
    // Rent pushes the total past 80% (8,000 + 1,100 of 10,000).
    expect((await spend(8000, 'housing', '2027-01-08T10:00:00+02:00')).alerts).toEqual([
      { categoryId: null, level: 'warning', percent: 91, limitMinor: E(10000) },
    ]);

    // Alerts switched off → none.
    await request(app).put('/budgets/current').set(auth).send({ ...budget, notifyExceed: false, notify80: false });
    expect((await spend(5000, 'shopping', '2027-01-09T10:00:00+02:00')).alerts).toEqual([]);
  });
});

describe('upcoming bills', () => {
  it('lists bills due in the next days, soonest first', async () => {
    const bill = (b: Record<string, unknown>) => request(app).post('/bills').set(auth).send(b).expect(201);
    await bill({ name: 'Internet', categoryId: 'telecom', amountMinor: E(500), frequency: 'monthly', dueDay: 12 });
    await bill({ name: 'Rent', categoryId: 'housing', amountMinor: E(8000), frequency: 'monthly', dueDay: 1 });
    await bill({ name: 'Club', categoryId: 'subscriptions', amountMinor: E(6000), frequency: 'yearly', dueDay: 15, dueMonth: 1 });
    // dueMonth is dropped for monthly bills.
    const netflix = await bill({ name: 'Netflix', categoryId: 'subscriptions', amountMinor: E(240), frequency: 'monthly', dueDay: 10, dueMonth: 5 });
    expect(netflix.body.item.dueMonth).toBeNull();

    const res = await request(app).get('/bills/upcoming?days=7').set(auth).expect(200);
    expect(res.body.upcoming.map((u: { bill: { name: string }; dueDate: string; inDays: number }) => [u.bill.name, u.dueDate, u.inDays])).toEqual([
      ['Netflix', '2027-01-10', 0],
      ['Internet', '2027-01-12', 2],
      ['Club', '2027-01-15', 5],
    ]);
  });
});

describe('transaction search and merchants', () => {
  it('searches merchant and note, filters by month, and remembers merchants', async () => {
    await spend(120, 'food', '2027-01-02T10:00:00+02:00', 'Seoudi Market');
    await spend(90, 'eating_out', '2027-01-03T10:00:00+02:00', 'Koshary El Tahrir');
    await spend(150, 'shopping', '2027-01-04T10:00:00+02:00', 'seoudi market');
    await spend(70, 'food', '2026-12-04T10:00:00+02:00', 'Seoudi Market');

    const found = (await request(app).get('/transactions?q=SEOUDI&month=2027-01').set(auth)).body.items;
    expect(found).toHaveLength(2);
    const merchants = (await request(app).get('/transactions/merchants').set(auth)).body.merchants;
    // Newest first; same name in another case counts once, with the latest category.
    expect(merchants).toEqual([
      { merchant: 'seoudi market', categoryId: 'shopping' },
      { merchant: 'Koshary El Tahrir', categoryId: 'eating_out' },
    ]);
  });
});
