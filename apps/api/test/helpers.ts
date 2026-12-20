import { createApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import type { GoogleVerifier } from '../src/lib/google';
import { createPrismaClient } from '../src/lib/prisma';

export const prisma = createPrismaClient();

export function buildApp(googleVerifier: GoogleVerifier | null = null) {
  return createApp({ env: loadEnv(), prisma, googleVerifier });
}

/** Remove users (and their tokens, by cascade) between tests. Reference tables stay. */
export async function resetUsers() {
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}
