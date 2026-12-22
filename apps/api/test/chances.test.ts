import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers, signUp } from './helpers';

/** The fixed "now": 10 Dec 2026, 2 pm in Cairo. */
const now = new Date('2026-12-10T14:00:00+02:00');
const app = buildApp(null, () => now);
const E = (egp: number) => egp * 100;
let auth: Record<string, string>;
let cashId: string;

beforeEach(async () => {
  await resetUsers();
  auth = await signUp(app);
  cashId = (
    await request(app).post('/accounts').set(auth).send({ name: 'Cash', type: 'cash', currency: 'EGP', openingBalanceMinor: E(100_000) })
  ).body.account.id;
});
afterAll(() => prisma.$disconnect());

async function call(method: 'get' | 'post' | 'put' | 'delete', path: string, body?: object, expected = 200) {
  const res = await request(app)[method](path).set(auth).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(expected);
  return res.body;
}
const spend = (categoryId: string, egp: number, day: string) =>
  call('post', '/transactions', { type: 'expense', accountId: cashId, amountMinor: E(egp), categoryId, occurredAt: `${day}T10:00:00.000Z` }, 201);

describe('personal chances', () => {
  it('finds chances in the user’s own money, and hides one for 30 days with “Not now”', async () => {
    expect((await call('get', '/chances')).chances).toMatchObject({ today: '2026-12-10', chances: [], hiddenCount: 0 });

    for (const month of ['09', '10', '11']) {
      await spend('food', 5000, `2026-${month}-05`);
      await spend('eating_out', 1000, `2026-${month}-12`);
    }
    await spend('eating_out', 900, '2026-12-08');
    await call('post', '/debts', { name: 'Bank loan', kind: 'loan', instalmentMinor: E(4000), remainingMinor: E(90_000), dueDay: 5, interestRateBps: 2400 }, 201);
    // Last month's budget: 10,000, of which 6,000 was spent.
    const user = await prisma.user.findFirstOrThrow();
    await prisma.budget.create({ data: { userId: user.id, month: '2026-11', totalLimitMinor: BigInt(E(10_000)) } });

    const c = (await call('get', '/chances')).chances;
    expect(c.chances.map((x: { kind: string }) => x.kind)).toEqual(['emergency_fund', 'overspend', 'debt_extra', 'budget_surplus', 'idle_cash']);
    const byKind = Object.fromEntries(c.chances.map((x: { kind: string }) => [x.kind, x]));
    // A typical month is 6,000 → 3 months = 18,000.
    expect(byKind.emergency_fund).toMatchObject({ amountMinor: E(18_000), params: { monthMinor: E(6000) } });
    // 900 in 10 days → 2,790 by the end of December, against 1,000 usually.
    expect(byKind.overspend).toMatchObject({ id: 'overspend:eating_out:2026-12', params: { categoryId: 'eating_out', percent: 179 } });
    expect(byKind.debt_extra).toMatchObject({ params: { name: 'Bank loan', extraMinor: E(1000) } });
    expect(byKind.budget_surplus).toMatchObject({ amountMinor: E(4000), params: { month: '2026-11' } });
    // 100,000 − 18,900 spent = 81,100 in cash, minus a month (6,000) → 75,000 (rounded down to thousands).
    expect(byKind.idle_cash).toMatchObject({ amountMinor: E(75_000) });

    await call('post', '/chances/overspend:eating_out:2026-12/dismiss', undefined, 204);
    const after = (await call('get', '/chances')).chances;
    expect(after.hiddenCount).toBe(1);
    expect(after.chances.map((x: { kind: string }) => x.kind)).not.toContain('overspend');
    const row = await prisma.chanceDismissal.findFirstOrThrow();
    expect(row.until.toISOString().slice(0, 10)).toBe('2027-01-09');

    await call('delete', '/chances/dismissed', undefined, 204);
    expect((await call('get', '/chances')).chances.hiddenCount).toBe(0);
  });

  it('adds the zakat reminder only when zakat is on', async () => {
    await call('put', '/zakat/profile', { goldPrice21Minor: E(1000), goldPriceDate: '2026-12-01', hawlStartDate: '2026-01-20' });
    expect((await call('get', '/chances')).chances.chances).toEqual([]);
    await request(app).patch('/me').set(auth).send({ faithLayerEnabled: true });
    const [z] = (await call('get', '/chances')).chances.chances;
    // 100,000 at 2.5% = 2,500, due on 9 Jan 2027 (354 days after 20 Jan 2026).
    expect(z).toMatchObject({ kind: 'zakat_due', amountMinor: E(2500), params: { dueDate: '2027-01-09', days: 30 } });
  });

  it('needs a sign-in', async () => {
    expect((await request(app).get('/chances')).status).toBe(401);
  });
});
