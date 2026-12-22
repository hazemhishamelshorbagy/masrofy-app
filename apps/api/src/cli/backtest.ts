/**
 * Walk-forward backtest of every strategy on every asset; only pairs that hold up out of sample
 * are switched on for the worker.
 *   npm run backtest [-- --symbol GOLD21_EGP]
 */
import { parseArgs } from 'node:util';

import { loadEnv } from '../config/env';
import { createPrismaClient } from '../lib/prisma';
import { backtestAll } from '../worker/engine-jobs';

const { values } = parseArgs({ options: { symbol: { type: 'string' } } });
const prisma = createPrismaClient(loadEnv().DATABASE_URL);
const results = await backtestAll(prisma, { symbol: values.symbol, log: (line) => console.info(line) });
console.info(`${results.filter((r) => r.passed).length} of ${results.length} strategy/asset pairs switched on.`);
await prisma.$disconnect();
