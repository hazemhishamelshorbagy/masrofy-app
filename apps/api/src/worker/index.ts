/**
 * The worker: runs the engine's jobs on a schedule, next to the API.
 *   npm run worker      (keeps running)
 * Price ingestion jobs (gold, FX, Binance…) are added with their sources in milestone 9; until then
 * prices come in with `npm run ingest`.
 */
import { dateInZone } from '@masrofy/shared';

import { loadEnv } from '../config/env';
import { createPrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE } from '../lib/time';
import { generateSignals, scoreOutcomes, syncStrategies } from './engine-jobs';

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);

type Job = { name: string; everyMinutes: number; run: () => Promise<string> };
const jobs: Job[] = [
  { name: 'signals', everyMinutes: 60, run: async () => `${await generateSignals(prisma, dateInZone(new Date(), APP_TIME_ZONE))} chances` },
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
