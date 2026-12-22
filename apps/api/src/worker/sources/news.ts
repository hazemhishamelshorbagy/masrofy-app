import { addDays } from '@masrofy/shared';

import type { PrismaClient } from '../../lib/prisma';
import { type Fetch, getText } from './http';

/**
 * Headlines come from Google News search feeds (one host, many Egyptian and world papers).
 * Note: Google allows these feeds for personal, non-commercial reading only. A public release needs a
 * licensed news source in their place.
 */
const feed = (q: string, lang: 'ar' | 'en') =>
  lang === 'ar'
    ? `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ar&gl=EG&ceid=EG:ar`
    : `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;

/** Which searches feed each market's news. */
export const NEWS_FEEDS: Record<string, string[]> = {
  GOLD24_EGP: [feed('سعر الذهب في مصر', 'ar')],
  USD_EGP: [feed('سعر الدولار في مصر', 'ar')],
  GOLD_WORLD_USD: [feed('gold price', 'en')],
  BTC_USDT: [feed('bitcoin price', 'en')],
  ETH_USDT: [feed('ethereum price', 'en')],
  SILVER999_EGP: [feed('سعر الفضة في مصر', 'ar')],
  SILVER_WORLD_USD: [feed('silver price', 'en')],
  // EGX stocks: Arabic news about each company's share ("سهم …").
  EGX_COMI: [feed('سهم البنك التجاري الدولي', 'ar')],
  EGX_TMGH: [feed('سهم طلعت مصطفى', 'ar')],
  EGX_ETEL: [feed('سهم المصرية للاتصالات', 'ar')],
  EGX_EAST: [feed('سهم الشرقية للدخان', 'ar')],
  EGX_SWDY: [feed('سهم السويدي إليكتريك', 'ar')],
  EGX_ABUK: [feed('سهم أبوقير للأسمدة', 'ar')],
  EGX_HRHO: [feed('سهم هيرميس', 'ar')],
  EGX_FWRY: [feed('سهم فوري', 'ar')],
};

export type Headline = { title: string; link: string; source: string | null; publishedAt: Date };

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
const tag = (item: string, name: string) => {
  const m = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]!) : null;
};

/** The items of an RSS feed. Google adds " - <paper>" to each title; that part is moved to `source`. */
export function parseRss(xml: string): Headline[] {
  const out: Headline[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const item = m[1]!;
    const rawTitle = tag(item, 'title');
    const link = tag(item, 'link');
    const date = new Date(tag(item, 'pubDate') ?? '');
    if (!rawTitle || !link || Number.isNaN(date.getTime())) continue;
    const source = tag(item, 'source');
    const title = source && rawTitle.endsWith(` - ${source}`) ? rawTitle.slice(0, -(source.length + 3)) : rawTitle;
    out.push({ title, link, source, publishedAt: date });
  }
  return out;
}

// Words that say the price went up or down. Rough on purpose: a headline is "up", "down" or neither.
const UP = [
  'ارتفاع', 'ارتفع', 'يرتفع', 'ترتفع', 'ارتفعت', 'صعود', 'يصعد', 'تصعد', 'صعد', 'قفزة', 'يقفز', 'تقفز', 'قفز', 'مكاسب', 'يربح', 'تربح', 'زيادة', 'أعلى مستوى',
  'rise', 'rises', 'rising', 'rose', 'surge', 'surges', 'soar', 'soars', 'rally', 'rallies', 'jump', 'jumps', 'gain', 'gains', 'climb', 'climbs', 'record high', 'higher', 'rebound', 'rebounds', 'recover', 'recovers', 'advance', 'advances', 'bullish',
];
const DOWN = [
  'انخفاض', 'انخفض', 'ينخفض', 'تنخفض', 'انخفضت', 'تراجع', 'يتراجع', 'تتراجع', 'تراجعت', 'هبوط', 'يهبط', 'تهبط', 'هبط', 'خسائر', 'يخسر', 'تخسر', 'خسارة', 'أدنى مستوى',
  'fall', 'falls', 'falling', 'fell', 'drop', 'drops', 'plunge', 'plunges', 'slump', 'slumps', 'slide', 'slides', 'tumble', 'tumbles', 'decline', 'declines', 'lower', 'loses', 'crash', 'panic', 'loss', 'losses', 'weak', 'weaker', 'slip', 'slips', 'sink', 'sinks', 'retreat', 'retreats', 'bearish',
];
const hits = (text: string, words: string[]) =>
  words.filter((w) => (/^[a-z ]+$/.test(w) ? new RegExp(`\\b${w}\\b`, 'i').test(text) : text.includes(w))).length;

/** 1 = the headline says the price went up, −1 = down, 0 = neither or both. */
export function toneOf(title: string): -1 | 0 | 1 {
  const diff = hits(title, UP) - hits(title, DOWN);
  return diff > 0 ? 1 : diff < 0 ? -1 : 0;
}

/** Fetch every market's feeds and save new headlines; old ones (over 30 days) are removed. */
export async function syncNews(prisma: PrismaClient, fetcher: Fetch, now: Date) {
  let saved = 0;
  const problems: string[] = [];
  for (const [symbol, urls] of Object.entries(NEWS_FEEDS)) {
    for (const url of urls) {
      try {
        const items = parseRss(await getText(fetcher, url)).filter((h) => h.publishedAt <= now);
        const r = await prisma.newsItem.createMany({
          data: items.map((h) => ({ assetSymbol: symbol, title: h.title.slice(0, 500), link: h.link.slice(0, 2000), source: h.source, publishedAt: h.publishedAt, tone: toneOf(h.title) })),
          skipDuplicates: true,
        });
        saved += r.count;
      } catch (error) {
        problems.push(`${symbol}: ${(error as Error).message}`);
      }
    }
  }
  await prisma.newsItem.deleteMany({ where: { publishedAt: { lt: new Date(now.getTime() - 30 * 86_400_000) } } });
  return { saved, problems };
}

/** Fewer headlines than this in the window: no opinion. */
export const MIN_HEADLINES = 5;
const WINDOW_DAYS = 3;

export type NewsTone = { score: number; count: number; up: number; down: number };

/**
 * The news mood for a market over the last 3 days: (up − down) / all headlines, from −1 to 1.
 * 0 when there are too few headlines to say.
 */
export async function newsTone(prisma: PrismaClient, symbol: string, today: string): Promise<NewsTone> {
  const since = new Date(`${addDays(today, -WINDOW_DAYS)}T00:00:00Z`);
  const rows = await prisma.newsItem.groupBy({ by: ['tone'], where: { assetSymbol: symbol, publishedAt: { gte: since } }, _count: true });
  const n = (t: number) => rows.find((r) => r.tone === t)?._count ?? 0;
  const up = n(1);
  const down = n(-1);
  const count = up + down + n(0);
  return { score: count >= MIN_HEADLINES ? (up - down) / count : 0, count, up, down };
}

/** The latest headlines for a market, newest first. */
export function latestHeadlines(prisma: PrismaClient, symbol: string, take = 5) {
  return prisma.newsItem.findMany({ where: { assetSymbol: symbol }, orderBy: { publishedAt: 'desc' }, take });
}
