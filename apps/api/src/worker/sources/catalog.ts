import { type AssetClass, EGX_STOCKS } from "@masrofy/shared";

/**
 * The markets the app follows by itself. `key` is the price's name at its source: a `data-price`
 * key on a livepriceofgold page (`page` says which), a Binance pair, or a Yahoo Finance symbol.
 */
export type CatalogAsset = {
  symbol: string;
  name: string;
  class: AssetClass;
  currency: string;
  costBps: number | null;
  source: "livepriceofgold" | "binance" | "yahoo";
  key: string;
  page?: "gold" | "silver";
};

export const CATALOG: CatalogAsset[] = [
  // EGP per gram of 24K. 21K is 21/24 of it (see GOLD21_OF_24), so it isn't stored twice.
  {
    symbol: "GOLD24_EGP",
    name: "Gold 24K (per gram)",
    class: "gold",
    currency: "EGP",
    costBps: null,
    source: "livepriceofgold",
    key: "GXAUUSD_EGP",
    page: "gold",
  },
  {
    symbol: "USD_EGP",
    name: "US dollar",
    class: "fx",
    currency: "EGP",
    costBps: null,
    source: "livepriceofgold",
    key: "USDEGP",
    page: "gold",
  },
  // EGP per gram of pure (999) silver; sterling (925) is 0.925 of it.
  {
    symbol: "SILVER999_EGP",
    name: "Silver 999 (per gram)",
    class: "silver",
    currency: "EGP",
    costBps: null,
    source: "livepriceofgold",
    key: "GXAGUSD_EGP",
    page: "silver",
  },
  // Silver futures in dollars an ounce: the world silver price, with years of history to test on
  // (the local price only builds up day by day). Cost is the local one: silver is bought here.
  {
    symbol: "SILVER_WORLD_USD",
    name: "Silver, world price",
    class: "silver",
    currency: "USD",
    costBps: null,
    source: "yahoo",
    key: "SI=F",
  },
  // PAX Gold: a token backed by one ounce of gold, so its daily closes are the world gold price
  // in dollars, with years of history the engine can test on straight away.
  {
    symbol: "GOLD_WORLD_USD",
    name: "Gold, world price (PAX Gold)",
    class: "gold",
    currency: "USD",
    costBps: 30,
    source: "binance",
    key: "PAXGUSDT",
  },
  {
    symbol: "BTC_USDT",
    name: "Bitcoin",
    class: "crypto",
    currency: "USD",
    costBps: null,
    source: "binance",
    key: "BTCUSDT",
  },
  {
    symbol: "ETH_USDT",
    name: "Ethereum",
    class: "crypto",
    currency: "USD",
    costBps: null,
    source: "binance",
    key: "ETHUSDT",
  },
  // EGX stocks (big, much-traded companies); Yahoo's symbol is the EGX code + ".CA".
  ...EGX_STOCKS.map(
    ({ code, name }): CatalogAsset => ({
      symbol: `EGX_${code}`,
      name,
      class: "stock",
      currency: "EGP",
      costBps: null,
      source: "yahoo",
      key: `${code}.CA`,
    }),
  ),
];

/** 21K gold is 21 parts in 24. */
export const GOLD21_OF_24 = 21 / 24;
