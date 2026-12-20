import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp, prisma, resetUsers } from './helpers';

const app = buildApp();
const ahmed = { name: 'Ahmed', email: 'ahmed@example.com', password: 'secret123' };

beforeEach(resetUsers);
afterAll(() => prisma.$disconnect());

describe('register', () => {
  it('creates a user and returns tokens without the password', async () => {
    const res = await request(app).post('/auth/register').send(ahmed);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ahmed@example.com', name: 'Ahmed', baseCurrency: 'EGP' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.accessToken).toBeTypeOf('string');
    expect(res.body.refreshToken).toBeTypeOf('string');

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'ahmed@example.com' } });
    expect(stored.passwordHash).not.toBe(ahmed.password);
  });

  it('rejects a duplicate email (case-insensitive)', async () => {
    await request(app).post('/auth/register').send(ahmed);
    const res = await request(app).post('/auth/register').send({ ...ahmed, email: 'AHMED@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects invalid input with field details', async () => {
    const res = await request(app).post('/auth/register').send({ name: '', email: 'bad', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });
});

describe('login', () => {
  beforeEach(async () => {
    await request(app).post('/auth/register').send(ahmed);
  });

  it('logs in with the right password', async () => {
    const res = await request(app).post('/auth/login').send({ email: ahmed.email, password: ahmed.password });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(ahmed.email);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app).post('/auth/login').send({ email: ahmed.email, password: 'nope12345' });
    const unknownEmail = await request(app).post('/auth/login').send({ email: 'x@example.com', password: 'nope12345' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});

describe('/me and tokens', () => {
  it('returns the user for a valid access token and 401 without one', async () => {
    const { body } = await request(app).post('/auth/register').send(ahmed);
    const me = await request(app).get('/me').set('Authorization', `Bearer ${body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(ahmed.email);

    expect((await request(app).get('/me')).status).toBe(401);
    expect((await request(app).get('/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
  });

  it('rotates refresh tokens and detects reuse', async () => {
    const { body } = await request(app).post('/auth/register').send(ahmed);
    const first = body.refreshToken as string;

    const rotated = await request(app).post('/auth/refresh').send({ refreshToken: first });
    expect(rotated.status).toBe(200);
    expect(rotated.body.refreshToken).not.toBe(first);

    // Using the old token again = possible theft → rejected, and the new token is revoked too.
    const reused = await request(app).post('/auth/refresh').send({ refreshToken: first });
    expect(reused.status).toBe(401);
    const afterTheft = await request(app).post('/auth/refresh').send({ refreshToken: rotated.body.refreshToken });
    expect(afterTheft.status).toBe(401);
  });

  it('logout makes the refresh token useless', async () => {
    const { body } = await request(app).post('/auth/register').send(ahmed);
    const out = await request(app).post('/auth/logout').send({ refreshToken: body.refreshToken });
    expect(out.status).toBe(204);
    const res = await request(app).post('/auth/refresh').send({ refreshToken: body.refreshToken });
    expect(res.status).toBe(401);
  });
});

describe('google sign-in', () => {
  it('returns 501 when Google is not configured', async () => {
    const res = await request(app).post('/auth/google').send({ idToken: 'some-google-id-token' });
    expect(res.status).toBe(501);
  });

  it('creates a user, then links by Google id on the next sign-in', async () => {
    const googleApp = buildApp(async (token) =>
      token === 'valid-google-token' ? { sub: 'g-123', email: 'mona@example.com', name: 'Mona' } : null,
    );
    const first = await request(googleApp).post('/auth/google').send({ idToken: 'valid-google-token' });
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({ email: 'mona@example.com', hasGoogle: true, hasPassword: false });

    const second = await request(googleApp).post('/auth/google').send({ idToken: 'valid-google-token' });
    expect(second.body.user.id).toBe(first.body.user.id);

    const bad = await request(googleApp).post('/auth/google').send({ idToken: 'forged-google-token' });
    expect(bad.status).toBe(401);
  });

  it('links Google to an existing email account', async () => {
    const reg = await request(app).post('/auth/register').send(ahmed);
    const googleApp = buildApp(async () => ({ sub: 'g-ahmed', email: ahmed.email, name: 'Ahmed G' }));
    const res = await request(googleApp).post('/auth/google').send({ idToken: 'valid-google-token' });
    expect(res.body.user.id).toBe(reg.body.user.id);
    expect(res.body.user).toMatchObject({ hasGoogle: true, hasPassword: true });
  });
});

describe('reference data', () => {
  it('lists seeded Egyptian categories and bill templates for a signed-in user', async () => {
    const { body } = await request(app).post('/auth/register').send(ahmed);
    const auth = { Authorization: `Bearer ${body.accessToken}` };

    const cats = await request(app).get('/reference/categories').set(auth);
    expect(cats.status).toBe(200);
    expect(cats.body.categories.map((c: { id: string }) => c.id)).toContain('food');

    const bills = await request(app).get('/reference/bill-templates').set(auth);
    expect(bills.body.billTemplates.map((b: { id: string }) => b.id)).toContain('home_internet');

    const currencies = await request(app).get('/reference/currencies').set(auth);
    expect(currencies.body.currencies).toContainEqual({ code: 'EGP', minorDigits: 2, name: 'Egyptian Pound' });
  });
});
