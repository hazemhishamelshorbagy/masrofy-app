import { execSync } from 'node:child_process';

/** Before all tests: create/upgrade the test database and fill reference data. */
export default function setup() {
  const env = {
    ...process.env,
    DATABASE_URL:
      process.env.TEST_DATABASE_URL ?? 'postgresql://masrofy:masrofy_dev_password@localhost:5432/masrofy_test',
  };
  execSync('npx prisma migrate deploy', { env, stdio: 'inherit' });
  execSync('npx tsx prisma/seed.ts', { env, stdio: 'inherit' });
}
