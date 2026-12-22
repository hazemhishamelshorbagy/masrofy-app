import { z } from 'zod';

import type { PriceBook } from './holdings';
import { STOCK_HOLDING_SYMBOLS } from './holdings';

/**
 * Prices you can watch: the markets the app follows, plus 21K gold (21/24 of the 24K price),
 * which is how most people in Egypt quote gold.
 */
export const ALERT_SYMBOLS = [
  'GOLD21_EGP',
  'GOLD24_EGP',
  'USD_EGP',
  'SILVER999_EGP',
  'GOLD_WORLD_USD',
  'SILVER_WORLD_USD',
  'BTC_USDT',
  'ETH_USDT',
  ...STOCK_HOLDING_SYMBOLS,
] as const;
export type AlertSymbol = (typeof ALERT_SYMBOLS)[number];

export const ALERT_DIRECTIONS = ['above', 'below'] as const;
export type AlertDirection = (typeof ALERT_DIRECTIONS)[number];

export const alertInputSchema = z.object({
  assetSymbol: z.enum(ALERT_SYMBOLS as unknown as [AlertSymbol, ...AlertSymbol[]]),
  direction: z.enum(ALERT_DIRECTIONS),
  /** The price to watch for, in the market's own currency (EGP, or USD for world prices and crypto). */
  target: z.number().positive().max(1e12),
});
export type AlertInput = z.infer<typeof alertInputSchema>;

/** waiting: not reached yet · hit: reached, not seen yet · seen: reached and dismissed. */
export type AlertStatus = 'waiting' | 'hit' | 'seen';

export type PriceAlert = AlertInput & {
  id: string;
  status: AlertStatus;
  /** The latest price and its day (null when the app has no price yet). */
  price: number | null;
  priceDate: string | null;
  /** When and at what price it was reached. */
  hitOn: string | null;
  hitPrice: number | null;
  createdAt: string;
};

/** The latest price of a watchable market (21K gold is worked out from 24K). */
export function alertPrice(symbol: AlertSymbol, prices: PriceBook): { close: number; date: string } | null {
  if (symbol === 'GOLD21_EGP') {
    const g24 = prices.GOLD24_EGP;
    return g24 ? { close: Math.round(g24.close * (21 / 24) * 100) / 100, date: g24.date } : null;
  }
  return prices[symbol] ?? null;
}

/** "Above 5,300" is reached at 5,300 or more; "below" at 5,300 or less. */
export const alertReached = (direction: AlertDirection, target: number, price: number) =>
  direction === 'above' ? price >= target : price <= target;
