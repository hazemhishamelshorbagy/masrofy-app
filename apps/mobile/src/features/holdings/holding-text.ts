import { type HoldingDto, normalizeDigits } from '@masrofy/shared';
import type { TFunction } from 'i18next';

/** "0.015" or "٠٫٠١٥" → 0.015. Null unless it's a positive number with up to 10 decimals. */
export function parseQuantity(text: string): number | null {
  const cleaned = normalizeDigits(text.trim()).replace('٫', '.').replace(',', '.');
  if (!/^\d+(\.\d{1,10})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n > 0 && n <= 1e12 ? n : null;
}

/** "22" or "22.5" (%) → 2200 / 2250 basis points. Null unless between 0.01% and 100%. */
export function parsePercentBps(text: string): number | null {
  const cleaned = normalizeDigits(text.trim()).replace('٫', '.').replace(',', '.').replace('%', '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const bps = Math.round(Number(cleaned) * 100);
  return bps >= 1 && bps <= 10_000 ? bps : null;
}

/** 2250 → "22.5%" */
export const bpsText = (bps: number) => `${Number((bps / 100).toFixed(2))}%`;

/** 0.015 → "0.015"; 1500 → "1,500" */
export const quantityText = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 10 });

const MARKET_NAME: Record<string, string> = { USD_EGP: 'usd', BTC_USDT: 'btc', ETH_USDT: 'eth' };

/** Short, to fit one line: "Gold 21K", "US dollar", "Bitcoin", "Certificate 22%", the fund's name. */
export function holdingTitle(h: HoldingDto, t: TFunction): string {
  switch (h.kind) {
    case 'gold':
      return t('holdings.titles.gold', { karat: h.karat });
    case 'silver':
      return t('holdings.titles.silver', { fineness: h.fineness });
    case 'stock':
      return t(`invest.prices.names.${h.assetSymbol}`);
    case 'fx':
    case 'crypto':
      return t(`holdings.titles.${MARKET_NAME[h.assetSymbol]}`);
    case 'certificate':
      return t('holdings.titles.certificate', { rate: bpsText(h.rateBps) });
    case 'fund':
      return h.label;
  }
}

/** How much: "10 g", "USD 500", "0.02", "200 shares", the bank's name, "120.5 units". */
export function holdingAmount(h: HoldingDto, t: TFunction): string {
  switch (h.kind) {
    case 'gold':
    case 'silver':
      return `${quantityText(h.milligrams / 1000)} g`;
    case 'stock':
      return t('holdings.shares', { count: h.quantity, shares: quantityText(h.quantity) });
    case 'fx':
      return `USD ${quantityText(h.quantity)}`;
    case 'crypto':
      return quantityText(h.quantity);
    case 'certificate':
      return h.label;
    case 'fund':
      return t('holdings.units', { count: h.quantity, units: quantityText(h.quantity) });
  }
}

/**
 * Prefill for "I bought this" on a market chance: the form's kind and market, and what to put in.
 * Null for markets you can't hold here (world gold is a price signal, not something you buy in Egypt).
 */
export function boughtParams(symbol: string, amountMinor: number): Record<string, string> | null {
  const cost: Record<string, string> = amountMinor > 0 ? { cost: String(amountMinor) } : {};
  if (symbol === 'GOLD24_EGP') return { kind: 'gold', karat: '24', ...cost };
  if (symbol === 'USD_EGP') return { kind: 'fx', ...cost };
  if (symbol === 'BTC_USDT' || symbol === 'ETH_USDT') return { kind: 'crypto', asset: symbol, ...cost };
  if (symbol === 'SILVER999_EGP') return { kind: 'silver', fineness: '999', ...cost };
  if (symbol.startsWith('EGX_')) return { kind: 'stock', asset: symbol, ...cost };
  return null;
}
