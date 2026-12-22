import {
  convertMinor,
  type CurrencyCode,
  dateInZone,
  goldValue,
  type HoldingDto,
  holdingDto,
  type HoldingInput,
  type HoldingsOverview,
  EGX_STOCKS,
  holdingAmountUnits,
  type SilverFineness,
  type StockSymbol,
  type HoldingSale,
  type PriceBook,
  type SellInput,
} from '@masrofy/shared';

import { AppError } from '../lib/errors';
import type { Holding, Prisma, Transaction } from '../generated/prisma/client';
import type { PrismaClient } from '../lib/prisma';
import { APP_TIME_ZONE, type Clock } from '../lib/time';
import type { FxService } from './fx-service';

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
const notFound = () => new AppError(404, 'HOLDING_NOT_FOUND', 'Holding not found');
const alreadySold = () => new AppError(409, 'HOLDING_SOLD', 'This was sold already');
const notSold = () => new AppError(409, 'HOLDING_NOT_SOLD', 'This hasn’t been sold');
const badRequest = (code: string, message: string) => new AppError(400, code, message);

type Move = Pick<Transaction, 'id' | 'type' | 'accountId' | 'amountMinor' | 'occurredAt' | 'note'>;
type Row = Holding & { transactions: Move[] };
const withMoves = {
  transactions: { select: { id: true, type: true, accountId: true, amountMinor: true, occurredAt: true, note: true } },
} as const;

/** Midday in Cairo on that date, for the account movement. */
const middayOf = (date: string) => new Date(`${date}T10:00:00Z`);

/** The same holding with a different amount (milligrams for gold, units otherwise). */
function resized(h: HoldingInput, amount: number): HoldingInput {
  if (h.kind === 'gold' || h.kind === 'silver') return { ...h, milligrams: amount };
  if (h.kind === 'certificate') return h;
  return { ...h, quantity: amount };
}

/** Short English note on the account movement ("Gold 21K, 10 g"). */
function describe(h: HoldingInput): string {
  switch (h.kind) {
    case 'gold':
      return `Gold ${h.karat}K, ${h.milligrams / 1000} g`;
    case 'silver':
      return `Silver ${h.fineness}, ${h.milligrams / 1000} g`;
    case 'stock':
      return `${EGX_STOCKS.find((s) => `EGX_${s.code}` === h.assetSymbol)?.name ?? h.assetSymbol}, ${h.quantity} shares`;
    case 'fx':
      return `US dollars, ${h.quantity}`;
    case 'crypto':
      return `${h.assetSymbol === 'BTC_USDT' ? 'Bitcoin' : 'Ethereum'}, ${h.quantity}`;
    case 'certificate':
      return `Certificate, ${h.label}`;
    case 'fund':
      return `Fund, ${h.label}`;
  }
}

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

function toInput(row: Row): HoldingInput {
  const paidFrom = row.transactions.find((t) => t.type === 'invest');
  const common = {
    label: row.label,
    costMinor: Number(row.costMinor),
    boughtOn: dateOnly(row.boughtOn),
    paidFromAccountId: paidFrom?.accountId ?? null,
  };
  switch (row.kind) {
    case 'gold':
      return { kind: 'gold', ...common, milligrams: row.milligrams!, karat: row.karat as 24 | 21 | 18 };
    case 'silver':
      return { kind: 'silver', ...common, milligrams: row.milligrams!, fineness: row.fineness as SilverFineness };
    case 'stock':
      return { kind: 'stock', ...common, assetSymbol: row.assetSymbol as StockSymbol, quantity: Number(row.quantity) };
    case 'fx':
      return { kind: 'fx', ...common, assetSymbol: row.assetSymbol as 'USD_EGP', quantity: Number(row.quantity) };
    case 'crypto':
      return { kind: 'crypto', ...common, assetSymbol: row.assetSymbol as 'BTC_USDT' | 'ETH_USDT', quantity: Number(row.quantity) };
    case 'certificate':
      return { kind: 'certificate', ...common, label: row.label ?? '', rateBps: row.rateBps!, termMonths: row.termMonths!, payout: row.payout! };
    case 'fund':
      return {
        kind: 'fund',
        ...common,
        label: row.label ?? '',
        quantity: Number(row.quantity),
        unitPriceMinor: Number(row.unitPriceMinor),
        priceOn: dateOnly(row.priceOn!),
      };
  }
}

function saleOf(row: Row): HoldingSale | null {
  if (!row.soldOn || row.soldForMinor === null) return null;
  const to = row.transactions.find((t) => t.type === 'divest');
  return { soldOn: dateOnly(row.soldOn), amountMinor: Number(row.soldForMinor), toAccountId: to?.accountId ?? null };
}

function toData(input: HoldingInput) {
  const empty = {
    milligrams: null,
    karat: null,
    fineness: null,
    assetSymbol: null,
    quantity: null,
    rateBps: null,
    termMonths: null,
    payout: null,
    unitPriceMinor: null,
    priceOn: null,
  };
  const common = { kind: input.kind, label: input.label || null, costMinor: BigInt(input.costMinor), boughtOn: new Date(`${input.boughtOn}T00:00:00Z`) };
  switch (input.kind) {
    case 'gold':
      return { ...empty, ...common, milligrams: input.milligrams, karat: input.karat };
    case 'silver':
      return { ...empty, ...common, milligrams: input.milligrams, fineness: input.fineness };
    case 'fx':
    case 'crypto':
    case 'stock':
      return { ...empty, ...common, assetSymbol: input.assetSymbol, quantity: input.quantity };
    case 'certificate':
      return { ...empty, ...common, rateBps: input.rateBps, termMonths: input.termMonths, payout: input.payout };
    case 'fund':
      return {
        ...empty,
        ...common,
        quantity: input.quantity,
        unitPriceMinor: BigInt(input.unitPriceMinor),
        priceOn: new Date(`${input.priceOn}T00:00:00Z`),
      };
  }
}

/** What the user bought (gold, dollars, crypto, certificates), valued at the latest saved prices. */
export function createHoldingsService(deps: { prisma: PrismaClient; fx: FxService; clock: Clock }) {
  const { prisma, fx, clock } = deps;
  const today = () => dateInZone(clock(), APP_TIME_ZONE);

  async function owned(userId: string, id: string): Promise<Row> {
    const row = await prisma.holding.findFirst({ where: { id, userId }, include: withMoves });
    if (!row) throw notFound();
    return row;
  }

  const dto = (row: Row, prices: PriceBook) => holdingDto(row.id, toInput(row), prices, today(), saleOf(row));

  /** The money moves only through the user's own, open, EGP accounts (costs and sales are in EGP). */
  async function egpAccount(userId: string, id: string) {
    const account = await prisma.account.findFirst({ where: { id, userId } });
    if (!account) throw badRequest('INVALID_ACCOUNT', 'Choose one of your accounts');
    if (account.isArchived) throw new AppError(409, 'ACCOUNT_ARCHIVED', 'This account is archived');
    if (account.currency !== 'EGP') throw badRequest('ACCOUNT_NOT_EGP', 'Choose an account in EGP');
    return account;
  }

  /** The purchase: money out of the account it was paid from (none when the cost is 0). */
  function purchaseData(userId: string, holdingId: string, input: HoldingInput): Prisma.TransactionUncheckedCreateInput | null {
    if (!input.paidFromAccountId || input.costMinor <= 0) return null;
    return {
      userId,
      accountId: input.paidFromAccountId,
      type: 'invest',
      amountMinor: BigInt(input.costMinor),
      currency: 'EGP',
      occurredAt: middayOf(input.boughtOn),
      note: describe(input),
      holdingId,
      source: 'holding',
    };
  }

  async function overview(userId: string): Promise<HoldingsOverview> {
    const [rows, prices] = await Promise.all([
      prisma.holding.findMany({ where: { userId }, include: withMoves, orderBy: { createdAt: 'asc' } }),
      loadPriceBook(prisma),
    ]);
    const all = rows.map((r) => dto(r, prices));
    const items = all.filter((i) => !i.sale);
    const sold = all.filter((i) => i.sale).sort((a, b) => (a.sale!.soldOn < b.sale!.soldOn ? 1 : -1));
    const priced = items.filter((i) => i.valueMinor !== null);
    return {
      items,
      totalValueMinor: priced.reduce((s, i) => s + i.valueMinor!, 0),
      totalCostMinor: items.reduce((s, i) => s + i.costMinor, 0),
      totalGainMinor: items.reduce((s, i) => s + (i.gainMinor ?? 0), 0),
      unpricedCount: items.length - priced.length,
      sold,
      realizedGainMinor: sold.reduce((s, i) => s + (i.gainMinor ?? 0), 0),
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
      return dto(await owned(userId, id), await loadPriceBook(prisma));
    },
    async create(userId: string, input: HoldingInput): Promise<HoldingDto> {
      if (input.paidFromAccountId) await egpAccount(userId, input.paidFromAccountId);
      const id = await prisma.$transaction(async (tx) => {
        const row = await tx.holding.create({ data: { ...toData(input), userId } });
        const purchase = purchaseData(userId, row.id, input);
        if (purchase) await tx.transaction.create({ data: purchase });
        return row.id;
      });
      return dto(await owned(userId, id), await loadPriceBook(prisma));
    },
    async replace(userId: string, id: string, input: HoldingInput): Promise<HoldingDto> {
      const row = await owned(userId, id);
      if (row.soldOn) throw alreadySold();
      if (input.kind !== row.kind) throw badRequest('KIND_CHANGED', 'Add it as a new item instead');
      if (input.paidFromAccountId) await egpAccount(userId, input.paidFromAccountId);
      await prisma.$transaction(async (tx) => {
        await tx.holding.update({ where: { id }, data: toData(input) });
        await tx.transaction.deleteMany({ where: { holdingId: id, type: 'invest' } });
        const purchase = purchaseData(userId, id, input);
        if (purchase) await tx.transaction.create({ data: purchase });
      });
      return dto(await owned(userId, id), await loadPriceBook(prisma));
    },
    /** Deletes it with its purchase and sale, as if it was never recorded. */
    async remove(userId: string, id: string): Promise<void> {
      await owned(userId, id);
      await prisma.holding.delete({ where: { id } });
    },

    /**
     * Sell all or part (a certificate: all, broken early or matured). A part becomes its own sold
     * item, taking its share of the cost and of the purchase from the account; the rest stays.
     */
    async sell(userId: string, id: string, input: SellInput): Promise<HoldingDto> {
      const row = await owned(userId, id);
      if (row.soldOn) throw alreadySold();
      const current = toInput(row);
      if (input.soldOn < current.boughtOn) throw badRequest('SOLD_BEFORE_BOUGHT', 'The sale can’t be before the purchase');
      if (input.toAccountId) await egpAccount(userId, input.toAccountId);
      const total = holdingAmountUnits(current);
      const part = input.part;
      if (part !== undefined) {
        if (total === null) throw badRequest('SELL_WHOLE', 'A certificate is sold whole');
        if (part > total) throw badRequest('PART_TOO_BIG', 'You can’t sell more than you have');
        if ((current.kind === 'gold' || current.kind === 'silver' || current.kind === 'stock') && !Number.isInteger(part)) {
          throw badRequest('INVALID_PART', 'Gold and silver are sold in milligrams, stocks in whole shares');
        }
      }
      const whole = part === undefined || total === null || part === total;

      const soldNote = describe(whole ? current : resized(current, part!));
      const soldId = await prisma.$transaction(async (tx) => {
        let target = id;
        if (!whole) {
          const share = part! / total!;
          const soldCost = Math.round(current.costMinor * share);
          const purchase = row.transactions.find((t) => t.type === 'invest');
          const sizeOf = (amount: number) =>
            current.kind === 'gold' || current.kind === 'silver' ? { milligrams: amount } : { quantity: amount };
          const created = await tx.holding.create({
            data: {
              userId,
              kind: row.kind,
              label: row.label,
              karat: row.karat,
              fineness: row.fineness,
              assetSymbol: row.assetSymbol,
              rateBps: row.rateBps,
              termMonths: row.termMonths,
              payout: row.payout,
              unitPriceMinor: row.unitPriceMinor,
              priceOn: row.priceOn,
              boughtOn: row.boughtOn,
              ...sizeOf(part!),
              costMinor: BigInt(soldCost),
            },
          });
          await tx.holding.update({
            where: { id },
            data: { ...sizeOf(total! - part!), costMinor: BigInt(current.costMinor - soldCost) },
          });
          // Split the purchase too, so each item keeps its own share of what left the account.
          if (purchase && soldCost > 0) {
            const left = purchase.amountMinor - BigInt(soldCost);
            if (left <= 0n) {
              await tx.transaction.update({ where: { id: purchase.id }, data: { holdingId: created.id, note: soldNote } });
            } else {
              await tx.transaction.update({
                where: { id: purchase.id },
                data: { amountMinor: left, note: describe(resized(current, total! - part!)) },
              });
              await tx.transaction.create({
                data: {
                  userId,
                  accountId: purchase.accountId,
                  type: 'invest',
                  amountMinor: BigInt(soldCost),
                  currency: 'EGP',
                  occurredAt: purchase.occurredAt,
                  note: soldNote,
                  holdingId: created.id,
                  source: 'holding',
                },
              });
            }
          }
          target = created.id;
        }
        await tx.holding.update({
          where: { id: target },
          data: { soldOn: new Date(`${input.soldOn}T00:00:00Z`), soldForMinor: BigInt(input.amountMinor) },
        });
        if (input.toAccountId && input.amountMinor > 0) {
          await tx.transaction.create({
            data: {
              userId,
              accountId: input.toAccountId,
              type: 'divest',
              amountMinor: BigInt(input.amountMinor),
              currency: 'EGP',
              occurredAt: middayOf(input.soldOn),
              note: soldNote,
              holdingId: target,
              source: 'holding',
            },
          });
        }
        return target;
      });
      return dto(await owned(userId, soldId), await loadPriceBook(prisma));
    },

    /** Undo a sale: it's owned again (as its own item) and the money leaves the account again. */
    async unsell(userId: string, id: string): Promise<HoldingDto> {
      const row = await owned(userId, id);
      if (!row.soldOn) throw notSold();
      await prisma.$transaction([
        prisma.transaction.deleteMany({ where: { holdingId: id, type: 'divest' } }),
        prisma.holding.update({ where: { id }, data: { soldOn: null, soldForMinor: null } }),
      ]);
      return dto(await owned(userId, id), await loadPriceBook(prisma));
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
