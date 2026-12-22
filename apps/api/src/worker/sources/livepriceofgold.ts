import { type Fetch, getText } from './http';

/** The page the user's own budget sheet reads the dollar rate from; it also lists gold per gram. */
export const GOLD_PAGE_URL = 'https://www.livepriceofgold.com/egypt-gold-price.html';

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

export async function fetchGoldPage(fetcher: Fetch) {
  return parseGoldPage(await getText(fetcher, GOLD_PAGE_URL));
}
