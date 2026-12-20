import { createApp } from './app';
import { loadEnv } from './config/env';
import { createPrismaClient } from './lib/prisma';

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);
const app = createApp({ env, prisma });

const server = app.listen(env.PORT, () => {
  console.info(`Masrofy API listening on http://localhost:${env.PORT}`);
});

function shutdown() {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
