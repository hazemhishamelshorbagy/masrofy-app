/**
 * Fetch today's prices once (gold and dollar from the gold page, crypto and world gold from Binance),
 * and the latest headlines (Google News).
 *   npm run prices
 * The first run also loads Binance's full daily history. The worker does the same every hour.
 */
import { dateInZone } from '@masrofy/shared';

import { loadEnv } from '../config/env';
import { createPrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE } from '../lib/time';
import { realFetch } from '../worker/sources/http';
import { syncNews } from '../worker/sources/news';
import { syncPrices } from '../worker/sources/sync';

const prisma = createPrismaClient(loadEnv().DATABASE_URL);
for (const r of await syncPrices(prisma, realFetch, dateInZone(new Date(), APP_TIME_ZONE))) {
  console.info(`${r.symbol}: ${r.saved} saved${r.note ? ` (${r.note})` : ''}`);
}
const news = await syncNews(prisma, realFetch, new Date());
console.info(`news: ${news.saved} new headlines${news.problems.length ? ` (${news.problems.join('; ')})` : ''}`);
await prisma.$disconnect();
