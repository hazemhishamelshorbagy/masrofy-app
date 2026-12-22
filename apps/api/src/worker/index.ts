/**
 * The worker: runs the engine's jobs on a schedule, next to the API.
 *   npm run worker      (keeps running)
 * Prices: gold and dollar from the gold page, crypto and world gold from Binance, every hour, just
 * before the signals. Other markets can still come in with `npm run ingest`.
 */
import { dateInZone } from '@masrofy/shared';

import { loadEnv } from '../config/env';
import { createPrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE } from '../lib/time';
import { checkAlerts } from '../services/alerts-service';
import { generateSignals, scoreOutcomes, syncStrategies } from './engine-jobs';
import { realFetch } from './sources/http';
import { syncNews } from './sources/news';
import { syncPrices } from './sources/sync';

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);

type Job = { name: string; everyMinutes: number; run: () => Promise<string> };
const today = () => dateInZone(new Date(), APP_TIME_ZONE);

/** Prices and news first, then signals on them. */
async function pricesThenSignals() {
  const synced = await syncPrices(prisma, realFetch, today());
  const news = await syncNews(prisma, realFetch, new Date());
  const problems = [...synced.filter((r) => r.note).map((r) => `${r.symbol}: ${r.note}`), ...news.problems];
  const saved = synced.reduce((n, r) => n + r.saved, 0);
  const alerts = await checkAlerts(prisma);
  return `${saved} prices, ${news.saved} headlines${problems.length ? ` (${problems.join('; ')})` : ''}, ${await generateSignals(prisma, today())} chances, ${alerts} alerts reached`;
}

const jobs: Job[] = [
  { name: 'prices+news+signals', everyMinutes: 60, run: pricesThenSignals },
  { name: 'outcomes', everyMinutes: 360, run: async () => `${await scoreOutcomes(prisma)} scored` },
];

async function runJob(job: Job) {
  const started = Date.now();
  try {
    console.info(`[worker] ${job.name}: ${await job.run()} (${Date.now() - started} ms)`);
  } catch (error) {
    console.error(`[worker] ${job.name} failed`, error);
  }
}

await syncStrategies(prisma);
const timers = jobs.map((job) => {
  void runJob(job);
  return setInterval(() => void runJob(job), job.everyMinutes * 60_000);
});

function shutdown() {
  timers.forEach(clearInterval);
  void prisma.$disconnect().finally(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
console.info(`[worker] started: ${jobs.map((j) => `${j.name} every ${j.everyMinutes} min`).join(', ')}`);
