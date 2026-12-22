import {
  type AlertInput,
  alertPrice,
  alertReached,
  type AlertSymbol,
  type PriceAlert as PriceAlertDto,
  type PriceBook,
} from '@masrofy/shared';

import type { PriceAlert } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import type { PrismaClient } from '../lib/prisma';
import type { Clock } from '../lib/time';
import { loadPriceBook } from './holdings-service';

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
const notFound = () => new AppError(404, 'ALERT_NOT_FOUND', 'Alert not found');
/** Enough for one person's watchlist; keeps the hourly check small. */
const MAX_ALERTS = 30;

function toDto(row: PriceAlert, prices: PriceBook): PriceAlertDto {
  const latest = alertPrice(row.assetSymbol as AlertSymbol, prices);
  return {
    id: row.id,
    assetSymbol: row.assetSymbol as AlertSymbol,
    direction: row.direction,
    target: Number(row.target),
    status: !row.hitOn ? 'waiting' : row.seenAt ? 'seen' : 'hit',
    price: latest?.close ?? null,
    priceDate: latest?.date ?? null,
    hitOn: row.hitOn ? dateOnly(row.hitOn) : null,
    hitPrice: row.hitPrice === null ? null : Number(row.hitPrice),
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Mark the waiting alerts whose price is now reached (all users, or one). Run after every price
 * update by the worker, and when someone opens their alerts. Returns how many were reached.
 */
export async function checkAlerts(prisma: PrismaClient, userId?: string, book?: PriceBook): Promise<number> {
  const waiting = await prisma.priceAlert.findMany({ where: { hitOn: null, ...(userId && { userId }) } });
  if (waiting.length === 0) return 0;
  const prices = book ?? (await loadPriceBook(prisma));
  let hit = 0;
  for (const a of waiting) {
    const latest = alertPrice(a.assetSymbol as AlertSymbol, prices);
    // Only prices from the day it was set on count, so an old price can't set it off.
    if (!latest || latest.date < dateOnly(a.createdAt)) continue;
    if (!alertReached(a.direction, Number(a.target), latest.close)) continue;
    const updated = await prisma.priceAlert.updateMany({
      where: { id: a.id, hitOn: null },
      data: { hitOn: new Date(`${latest.date}T00:00:00Z`), hitPrice: latest.close },
    });
    hit += updated.count;
  }
  return hit;
}

/** The user's watchlist: alerts on prices, shown in the app when reached (no phone notifications yet). */
export function createAlertsService(deps: { prisma: PrismaClient; clock: Clock }) {
  const { prisma, clock } = deps;

  async function owned(userId: string, id: string) {
    const row = await prisma.priceAlert.findFirst({ where: { id, userId } });
    if (!row) throw notFound();
    return row;
  }

  async function one(row: PriceAlert) {
    return toDto(row, await loadPriceBook(prisma));
  }

  return {
    /** Newest first; reached ones not yet seen come first. */
    async list(userId: string): Promise<PriceAlertDto[]> {
      const prices = await loadPriceBook(prisma);
      await checkAlerts(prisma, userId, prices);
      const rows = await prisma.priceAlert.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
      const rank = { hit: 0, waiting: 1, seen: 2 } as const;
      return rows.map((r) => toDto(r, prices)).sort((a, b) => rank[a.status] - rank[b.status]);
    },

    async create(userId: string, input: AlertInput): Promise<PriceAlertDto> {
      if ((await prisma.priceAlert.count({ where: { userId } })) >= MAX_ALERTS) {
        throw new AppError(409, 'TOO_MANY_ALERTS', `You can watch up to ${MAX_ALERTS} prices`);
      }
      const prices = await loadPriceBook(prisma);
      const latest = alertPrice(input.assetSymbol, prices);
      // Already there: say so now rather than going off straight away.
      if (latest && alertReached(input.direction, input.target, latest.close)) {
        throw new AppError(400, 'ALERT_ALREADY_REACHED', `The price is already ${input.direction} that (${latest.close})`);
      }
      const row = await prisma.priceAlert.create({ data: { userId, ...input, createdAt: clock() } });
      return toDto(row, prices);
    },

    /** Dismiss a reached alert from Home (it stays in the list as done). */
    async seen(userId: string, id: string): Promise<PriceAlertDto> {
      const row = await owned(userId, id);
      if (!row.hitOn) throw new AppError(409, 'ALERT_NOT_REACHED', 'This alert hasn’t been reached yet');
      return one(await prisma.priceAlert.update({ where: { id }, data: { seenAt: clock() } }));
    },

    /** Watch again from today. */
    async rearm(userId: string, id: string): Promise<PriceAlertDto> {
      await owned(userId, id);
      return one(await prisma.priceAlert.update({ where: { id }, data: { hitOn: null, hitPrice: null, seenAt: null, createdAt: clock() } }));
    },

    async remove(userId: string, id: string): Promise<void> {
      await owned(userId, id);
      await prisma.priceAlert.delete({ where: { id } });
    },
  };
}

export type AlertsService = ReturnType<typeof createAlertsService>;
