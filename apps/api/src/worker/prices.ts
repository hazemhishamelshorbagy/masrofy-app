import type { AssetClass } from '@masrofy/shared';

import type { PrismaClient } from '../lib/prisma';

export type PriceRow = { date: string; close: number };

/** An ingestion adapter: fetches daily closes for one asset. Real sources arrive in milestone 9. */
export type PriceAdapter = { name: string; fetch: (asset: { symbol: string; class: AssetClass }) => Promise<PriceRow[]> };

/**
 * Reads "date,close" lines (a header line is fine), e.g. a CSV exported from a price publisher.
 * Rejects the whole file on the first bad line, saying which one.
 */
export function parsePriceCsv(text: string): PriceRow[] {
  const rows: PriceRow[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || (i === 0 && !/^\d{4}-/.test(line))) return;
    const [date, close] = line.split(/[,;\t]/).map((s) => s.trim());
    const value = Number(close);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !(value > 0)) throw new Error(`Line ${i + 1}: expected "YYYY-MM-DD,price", got "${line}"`);
    rows.push({ date, close: value });
  });
  const seen = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.date)) throw new Error(`Date ${r.date} appears twice`);
    seen.add(r.date);
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/** Save closes (a newer value for the same day replaces the old one). */
export async function savePrices(prisma: PrismaClient, assetId: string, rows: PriceRow[], source: string) {
  for (let i = 0; i < rows.length; i += 500) {
    await prisma.$transaction(
      rows.slice(i, i + 500).map((r) =>
        prisma.assetPrice.upsert({
          where: { assetId_date: { assetId, date: new Date(`${r.date}T00:00:00Z`) } },
          create: { assetId, date: new Date(`${r.date}T00:00:00Z`), close: r.close, source },
          update: { close: r.close, source },
        }),
      ),
    );
  }
  return rows.length;
}

/** All closes of an asset, oldest first. */
export async function loadSeries(prisma: PrismaClient, assetId: string) {
  const rows = await prisma.assetPrice.findMany({ where: { assetId }, orderBy: { date: 'asc' }, select: { date: true, close: true } });
  return { dates: rows.map((r) => r.date.toISOString().slice(0, 10)), closes: rows.map((r) => Number(r.close)) };
}
