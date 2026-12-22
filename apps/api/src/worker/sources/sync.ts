import { addDays } from '@masrofy/shared';

import type { PrismaClient } from '../../lib/prisma';
import { savePrices } from '../prices';
import { binanceDaily } from './binance';
import { CATALOG, type CatalogAsset } from './catalog';
import type { Fetch } from './http';
import { fetchGoldPage } from './livepriceofgold';

/** A new price more than 25% away from the last one is taken as a reading error and not saved. */
const MAX_JUMP = 0.25;

export type SyncResult = { symbol: string; saved: number; note?: string };

async function ensureAsset(prisma: PrismaClient, a: CatalogAsset) {
  return prisma.asset.upsert({
    where: { symbol: a.symbol },
    create: { symbol: a.symbol, name: a.name, class: a.class, currency: a.currency, costBps: a.costBps },
    update: {},
  });
}

const lastPrice = (prisma: PrismaClient, assetId: string) =>
  prisma.assetPrice.findFirst({ where: { assetId }, orderBy: { date: 'desc' }, select: { date: true, close: true } });

/**
 * Fetch today's prices from every source and save them.
 * - Gold page: one price a day (Cairo date), replaced on each run so the last one of the day stays.
 *   Days the market is shut (the price hasn't moved at all since the last saved day) are skipped.
 * - Binance: the whole history the first time, then from the last saved day on.
 * One source failing doesn't stop the others; its assets get a note instead.
 */
export async function syncPrices(prisma: PrismaClient, fetcher: Fetch, today: string): Promise<SyncResult[]> {
  const results: SyncResult[] = [];

  const goldAssets = CATALOG.filter((a) => a.source === 'livepriceofgold');
  let page: Record<string, number> | null = null;
  let pageError = '';
  try {
    page = await fetchGoldPage(fetcher);
  } catch (error) {
    pageError = (error as Error).message;
  }
  for (const a of goldAssets) {
    const asset = await ensureAsset(prisma, a);
    const price = page?.[a.key];
    if (!price) {
      results.push({ symbol: a.symbol, saved: 0, note: page ? `${a.key} not on the page` : pageError });
      continue;
    }
    const last = await lastPrice(prisma, asset.id);
    const lastDate = last?.date.toISOString().slice(0, 10);
    const lastClose = last ? Number(last.close) : null;
    if (lastClose && Math.abs(price / lastClose - 1) > MAX_JUMP) {
      results.push({ symbol: a.symbol, saved: 0, note: `${price} is too far from the last price ${lastClose}; not saved` });
      continue;
    }
    if (lastClose === price && lastDate !== today) {
      results.push({ symbol: a.symbol, saved: 0, note: 'market shut (price unchanged)' });
      continue;
    }
    results.push({ symbol: a.symbol, saved: await savePrices(prisma, asset.id, [{ date: today, close: price }], a.source) });
  }

  for (const a of CATALOG.filter((x) => x.source === 'binance')) {
    const asset = await ensureAsset(prisma, a);
    try {
      const last = await lastPrice(prisma, asset.id);
      const since = last ? last.date.toISOString().slice(0, 10) : undefined;
      const rows = (await binanceDaily(fetcher, a.key, since)).filter((r) => r.date <= addDays(today, 1));
      results.push({ symbol: a.symbol, saved: await savePrices(prisma, asset.id, rows, a.source) });
    } catch (error) {
      results.push({ symbol: a.symbol, saved: 0, note: (error as Error).message });
    }
  }
  return results;
}
