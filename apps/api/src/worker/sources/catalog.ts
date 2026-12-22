import type { AssetClass } from '@masrofy/shared';

/**
 * The markets the app follows by itself. `key` is the price's name at its source: a `data-price`
 * key on the gold page, or a Binance pair.
 */
export type CatalogAsset = {
  symbol: string;
  name: string;
  class: AssetClass;
  currency: string;
  costBps: number | null;
  source: 'livepriceofgold' | 'binance';
  key: string;
};

export const CATALOG: CatalogAsset[] = [
  // EGP per gram of 24K. 21K is 21/24 of it (see GOLD21_OF_24), so it isn't stored twice.
  { symbol: 'GOLD24_EGP', name: 'Gold 24K (per gram)', class: 'gold', currency: 'EGP', costBps: null, source: 'livepriceofgold', key: 'GXAUUSD_EGP' },
  { symbol: 'USD_EGP', name: 'US dollar', class: 'fx', currency: 'EGP', costBps: null, source: 'livepriceofgold', key: 'USDEGP' },
  // PAX Gold: a token backed by one ounce of gold, so its daily closes are the world gold price
  // in dollars, with years of history the engine can test on straight away.
  { symbol: 'GOLD_WORLD_USD', name: 'Gold, world price (PAX Gold)', class: 'gold', currency: 'USD', costBps: 30, source: 'binance', key: 'PAXGUSDT' },
  { symbol: 'BTC_USDT', name: 'Bitcoin', class: 'crypto', currency: 'USD', costBps: null, source: 'binance', key: 'BTCUSDT' },
  { symbol: 'ETH_USDT', name: 'Ethereum', class: 'crypto', currency: 'USD', costBps: null, source: 'binance', key: 'ETHUSDT' },
];

/** 21K gold is 21 parts in 24. */
export const GOLD21_OF_24 = 21 / 24;
