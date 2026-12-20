import 'dotenv/config';

import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // `prisma generate` does not need a database, so this may be empty there.
    // Migrate/seed commands need it: copy .env.example to .env first.
    url: process.env.DATABASE_URL ?? '',
  },
});
