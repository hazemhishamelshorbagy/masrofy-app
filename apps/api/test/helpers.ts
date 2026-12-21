import request from 'supertest';

import { createApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import type { GoogleVerifier } from '../src/lib/google';
import { createPrismaClient } from '../src/lib/prisma';

export const prisma = createPrismaClient();

export function buildApp(googleVerifier: GoogleVerifier | null = null, clock?: () => Date) {
  return createApp({ env: loadEnv(), prisma, googleVerifier, clock });
}

/** Remove users (and their tokens, by cascade) between tests. Reference tables stay. */
export async function resetUsers() {
  await prisma.transaction.deleteMany({ where: { refundOfId: { not: null } } });
  await prisma.transaction.deleteMany();
  await prisma.fxRate.deleteMany();
  await prisma.account.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}

/** Register a user and return the Authorization header for their requests. */
export async function signUp(app: Parameters<typeof request>[0], email = 'ahmed@example.com') {
  const res = await request(app).post('/auth/register').send({ name: 'Ahmed', email, password: 'secret123' });
  return { Authorization: `Bearer ${res.body.accessToken as string}` };
}
