/**
 * Fetch today's prices once (gold and dollar from the gold page, crypto and world gold from Binance).
 *   npm run prices
 * The first run also loads Binance's full daily history. The worker does the same every hour.
 */
import { dateInZone } from '@masrofy/shared';

import { loadEnv } from '../config/env';
import { createPrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE } from '../lib/time';
import { realFetch } from '../worker/sources/http';
import { syncPrices } from '../worker/sources/sync';

const prisma = createPrismaClient(loadEnv().DATABASE_URL);
for (const r of await syncPrices(prisma, realFetch, dateInZone(new Date(), APP_TIME_ZONE))) {
  console.info(`${r.symbol}: ${r.saved} saved${r.note ? ` (${r.note})` : ''}`);
}
await prisma.$disconnect();
