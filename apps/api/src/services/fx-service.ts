import type { FxRateInput } from '@masrofy/shared';

import type { PrismaClient } from '../lib/prisma';
import { decimalToString, toDateOnly } from '../lib/money';

export function createFxService(prisma: PrismaClient) {
  return {
    /** Latest known rate for 1 `base` → `quote`: the user's own rates and official rates both count. */
    async latestRate(userId: string, base: string, quote: string): Promise<string | null> {
      if (base === quote) return '1';
      const row = await prisma.fxRate.findFirst({
        where: { base, quote, OR: [{ userId }, { userId: null }] },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      });
      return row ? decimalToString(row.rate) : null;
    },

    async saveManualRate(userId: string, input: FxRateInput) {
      const row = await prisma.fxRate.create({
        data: {
          userId,
          base: input.base,
          quote: input.quote,
          rate: input.rate,
          date: toDateOnly(input.date),
          source: 'manual',
        },
      });
      return toFxRateDto(row);
    },

    async list(userId: string, base?: string, quote?: string) {
      const rows = await prisma.fxRate.findMany({
        where: { OR: [{ userId }, { userId: null }], ...(base ? { base } : {}), ...(quote ? { quote } : {}) },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      });
      return rows.map(toFxRateDto);
    },
  };
}

function toFxRateDto(row: {
  id: string;
  base: string;
  quote: string;
  rate: { toFixed: () => string };
  date: Date;
  source: string;
  userId: string | null;
}) {
  return {
    id: row.id,
    base: row.base,
    quote: row.quote,
    rate: decimalToString(row.rate),
    date: row.date.toISOString().slice(0, 10),
    source: row.source,
    isOfficial: row.userId === null,
  };
}

export type FxService = ReturnType<typeof createFxService>;
