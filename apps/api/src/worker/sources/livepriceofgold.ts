import { type Fetch, getText } from './http';

/** The page the user's own budget sheet reads the dollar rate from; it also lists gold per gram. */
export const GOLD_PAGE_URL = 'https://www.livepriceofgold.com/egypt-gold-price.html';
/** The same site's silver page (EGP per gram of 999, 925… silver), with the same `data-price` keys. */
export const SILVER_PAGE_URL = 'https://www.livepriceofgold.com/silver-price/egypt.html';
export const PAGE_URLS = { gold: GOLD_PAGE_URL, silver: SILVER_PAGE_URL } as const;

/**
 * The prices on the page, by their `data-price` key, e.g. USDEGP (EGP per dollar) or
 * GXAUUSD_EGP (EGP per gram of 24K gold). The first value of each key wins (the page repeats some).
 */
export function parseGoldPage(html: string): Record<string, number> {
  const prices: Record<string, number> = {};
  for (const m of html.matchAll(/data-price="([A-Z0-9_]+)"[^>]*>\s*([\d,]+(?:\.\d+)?)\s*</g)) {
    const key = m[1]!;
    const value = Number(m[2]!.replace(/,/g, ''));
    if (!(key in prices) && value > 0) prices[key] = value;
  }
  return prices;
}

export async function fetchGoldPage(fetcher: Fetch, url: string = GOLD_PAGE_URL) {
  return parseGoldPage(await getText(fetcher, url));
}
