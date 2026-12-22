/**
 * Load daily prices for one asset from a CSV file ("date,close" per line).
 *   npm run ingest -- --symbol GOLD21_EGP --name "Gold 21K (per gram)" --class gold --currency EGP --file prices.csv [--cost 150]
 * The asset is created the first time; later runs add or update prices.
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { ASSET_CLASSES, type AssetClass } from '@masrofy/shared';

import { loadEnv } from '../config/env';
import { createPrismaClient } from '../lib/prisma';
import { parsePriceCsv, savePrices } from '../worker/prices';

const { values } = parseArgs({
  options: {
    symbol: { type: 'string' },
    name: { type: 'string' },
    class: { type: 'string' },
    currency: { type: 'string' },
    file: { type: 'string' },
    cost: { type: 'string' },
    source: { type: 'string', default: 'csv' },
  },
});
if (!values.symbol || !values.file) throw new Error('Need --symbol and --file');
const rows = parsePriceCsv(readFileSync(values.file, 'utf8'));
const prisma = createPrismaClient(loadEnv().DATABASE_URL);
let asset = await prisma.asset.findUnique({ where: { symbol: values.symbol } });
if (!asset) {
  const cls = values.class as AssetClass;
  if (!ASSET_CLASSES.includes(cls) || !values.name || !/^[A-Z]{3}$/.test(values.currency ?? '')) {
    throw new Error(`New asset: need --name, --class (${ASSET_CLASSES.join('|')}) and --currency (3 letters)`);
  }
  asset = await prisma.asset.create({
    data: { symbol: values.symbol, name: values.name, class: cls, currency: values.currency!, costBps: values.cost ? Number(values.cost) : null },
  });
}
await savePrices(prisma, asset.id, rows, values.source!);
console.info(`${asset.symbol}: saved ${rows.length} prices (${rows[0]?.date} → ${rows[rows.length - 1]?.date})`);
await prisma.$disconnect();
