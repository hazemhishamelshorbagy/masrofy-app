import {
  convertMinor,
  type CurrencyCode,
  dateInZone,
  goldValue,
  type HoldingDto,
  holdingDto,
  type HoldingInput,
  type HoldingsOverview,
  type PriceBook,
} from '@masrofy/shared';

import { AppError } from '../lib/errors';
import type { Holding } from '../generated/prisma/client';
import type { PrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE, type Clock } from '../lib/time';
import type { FxService } from './fx-service';

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
const notFound = () => new AppError(404, 'HOLDING_NOT_FOUND', 'Holding not found');

/** Latest close of every active market, by symbol. */
export async function loadPriceBook(prisma: PrismaClient): Promise<PriceBook> {
  const assets = await prisma.asset.findMany({
    where: { isActive: true },
    select: { symbol: true, prices: { orderBy: { date: 'desc' }, take: 1, select: { date: true, close: true } } },
  });
  const book: PriceBook = {};
  for (const a of assets) {
    const p = a.prices[0];
    if (p) book[a.symbol] = { close: Number(p.close), date: dateOnly(p.date) };
  }
  return book;
}

function toInput(row: Holding): HoldingInput {
  const common = { label: row.label, costMinor: Number(row.costMinor), boughtOn: dateOnly(row.boughtOn) };
  switch (row.kind) {
    case 'gold':
      return { kind: 'gold', ...common, milligrams: row.milligrams!, karat: row.karat as 24 | 21 | 18 };
    case 'fx':
      return { kind: 'fx', ...common, assetSymbol: row.assetSymbol as 'USD_EGP', quantity: Number(row.quantity) };
    case 'crypto':
      return { kind: 'crypto', ...common, assetSymbol: row.assetSymbol as 'BTC_USDT' | 'ETH_USDT', quantity: Number(row.quantity) };
    case 'certificate':
      return { kind: 'certificate', ...common, label: row.label ?? '', rateBps: row.rateBps!, termMonths: row.termMonths!, payout: row.payout! };
  }
}

function toData(input: HoldingInput) {
  const empty = { milligrams: null, karat: null, assetSymbol: null, quantity: null, rateBps: null, termMonths: null, payout: null };
  const common = { kind: input.kind, label: input.label || null, costMinor: BigInt(input.costMinor), boughtOn: new Date(`${input.boughtOn}T00:00:00Z`) };
  switch (input.kind) {
    case 'gold':
      return { ...empty, ...common, milligrams: input.milligrams, karat: input.karat };
    case 'fx':
    case 'crypto':
      return { ...empty, ...common, assetSymbol: input.assetSymbol, quantity: input.quantity };
    case 'certificate':
      return { ...empty, ...common, rateBps: input.rateBps, termMonths: input.termMonths, payout: input.payout };
  }
}

/** What the user bought (gold, dollars, crypto, certificates), valued at the latest saved prices. */
export function createHoldingsService(deps: { prisma: PrismaClient; fx: FxService; clock: Clock }) {
  const { prisma, fx, clock } = deps;
  const today = () => dateInZone(clock(), APP_TIME_ZONE);

  async function owned(userId: string, id: string) {
    const row = await prisma.holding.findFirst({ where: { id, userId } });
    if (!row) throw notFound();
    return row;
  }

  async function overview(userId: string): Promise<HoldingsOverview> {
    const [rows, prices] = await Promise.all([
      prisma.holding.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      loadPriceBook(prisma),
    ]);
    const items = rows.map((r) => holdingDto(r.id, toInput(r), prices, today()));
    const priced = items.filter((i) => i.valueMinor !== null);
    return {
      items,
      totalValueMinor: priced.reduce((s, i) => s + i.valueMinor!, 0),
      totalCostMinor: items.reduce((s, i) => s + i.costMinor, 0),
      totalGainMinor: items.reduce((s, i) => s + (i.gainMinor ?? 0), 0),
      unpricedCount: items.length - priced.length,
    };
  }

  /** EGP → the user's base currency (the app is EGP-first; other bases need a rate). */
  async function toBase(userId: string, egpMinor: number): Promise<number | null> {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { baseCurrency: true } });
    const base = user.baseCurrency as CurrencyCode;
    if (base === 'EGP') return egpMinor;
    const rate = await fx.latestRate(userId, 'EGP', base);
    return rate ? convertMinor(egpMinor, 'EGP', base, rate) : null;
  }

  return {
    overview,

    async get(userId: string, id: string): Promise<HoldingDto> {
      const row = await owned(userId, id);
      return holdingDto(row.id, toInput(row), await loadPriceBook(prisma), today());
    },
    async create(userId: string, input: HoldingInput): Promise<HoldingDto> {
      const row = await prisma.holding.create({ data: { ...toData(input), userId } });
      return holdingDto(row.id, toInput(row), await loadPriceBook(prisma), today());
    },
    async replace(userId: string, id: string, input: HoldingInput): Promise<HoldingDto> {
      await owned(userId, id);
      const row = await prisma.holding.update({ where: { id }, data: toData(input) });
      return holdingDto(row.id, toInput(row), await loadPriceBook(prisma), today());
    },
    async remove(userId: string, id: string): Promise<void> {
      await owned(userId, id);
      await prisma.holding.delete({ where: { id } });
    },

    /** Total worth for net worth, in the base currency (null when it can't be converted). */
    async netWorthMinor(userId: string): Promise<number | null> {
      const { totalValueMinor, items } = await overview(userId);
      return items.length === 0 ? 0 : toBase(userId, totalValueMinor);
    },

    /**
     * Worth for zakat, in the base currency: gold at the zakat settings' price (so it matches the
     * nisab), everything else at the latest prices.
     */
    async zakatMinor(userId: string, gold21PriceMinor: number | null): Promise<number | null> {
      const { items } = await overview(userId);
      if (items.length === 0) return 0;
      const egp = items.reduce((s, i) => {
        if (i.kind === 'gold' && gold21PriceMinor !== null) return s + goldValue(i.milligrams, i.karat, gold21PriceMinor);
        return s + (i.valueMinor ?? 0);
      }, 0);
      return toBase(userId, egp);
    },
  };
}

export type HoldingsService = ReturnType<typeof createHoldingsService>;
