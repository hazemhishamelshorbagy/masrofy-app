import { z } from 'zod';

import { clampedDate, diffDays, parseDate, shiftMonth } from './dates';

/** What the user can record as bought. */
export const HOLDING_KINDS = ['gold', 'silver', 'fx', 'crypto', 'stock', 'certificate', 'fund'] as const;
export type HoldingKind = (typeof HOLDING_KINDS)[number];

export const HOLDING_KARATS = [24, 21, 18] as const;
/** Markets the app has live prices for (see the worker's catalog). */
export const FX_HOLDING_SYMBOLS = ['USD_EGP'] as const;
export const CRYPTO_HOLDING_SYMBOLS = ['BTC_USDT', 'ETH_USDT'] as const;

/** EGX stocks the app follows (Yahoo Finance symbol = code + ".CA"); the app's symbol is EGX_<code>. */
export const EGX_STOCKS = [
  { code: 'COMI', name: 'CIB (Commercial International Bank)' },
  { code: 'TMGH', name: 'Talaat Moustafa Group' },
  { code: 'ETEL', name: 'Telecom Egypt' },
  { code: 'EAST', name: 'Eastern Company' },
  { code: 'SWDY', name: 'Elsewedy Electric' },
  { code: 'ABUK', name: 'Abu Qir Fertilizers' },
  { code: 'HRHO', name: 'EFG Holding' },
  { code: 'FWRY', name: 'Fawry' },
] as const;
export const STOCK_HOLDING_SYMBOLS = EGX_STOCKS.map((s) => `EGX_${s.code}` as const);
export type StockSymbol = (typeof STOCK_HOLDING_SYMBOLS)[number];

/** Silver purity in parts per thousand: pure (999), sterling (925), older jewellery (800). */
export const SILVER_FINENESS = [999, 925, 800] as const;
export type SilverFineness = (typeof SILVER_FINENESS)[number];
/** The price page lists 999 as pure silver; other purities are that share of it (925 → 0.925). */
const silverShare = (f: SilverFineness) => (f === 999 ? 1 : f / 1000);
export const CERTIFICATE_PAYOUTS = ['monthly', 'quarterly', 'yearly', 'maturity'] as const;
export type CertificatePayout = (typeof CERTIFICATE_PAYOUTS)[number];

const common = {
  label: z.string().trim().max(60).nullable().default(null),
  /** What was paid, EGP piasters. */
  costMinor: z.number().int().min(0).max(1e13),
  boughtOn: z.iso.date(),
  /**
   * The account the money came out of (EGP only). Its balance goes down by the cost, as an
   * "invest" movement that isn't spending. Null = bought with money the app doesn't track.
   */
  paidFromAccountId: z.uuid().nullable().default(null),
};

export const holdingInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('gold'), ...common, milligrams: z.number().int().positive().max(1e9), karat: z.union([z.literal(24), z.literal(21), z.literal(18)]) }),
  z.object({
    kind: z.literal('silver'),
    ...common,
    milligrams: z.number().int().positive().max(1e10),
    fineness: z.union([z.literal(999), z.literal(925), z.literal(800)]),
  }),
  z.object({
    kind: z.literal('stock'),
    ...common,
    assetSymbol: z.enum(STOCK_HOLDING_SYMBOLS as [StockSymbol, ...StockSymbol[]]),
    /** Shares owned (whole shares on the EGX). */
    quantity: z.number().int().positive().max(1e10),
  }),
  z.object({ kind: z.literal('fx'), ...common, assetSymbol: z.enum(FX_HOLDING_SYMBOLS), quantity: z.number().positive().max(1e12) }),
  z.object({ kind: z.literal('crypto'), ...common, assetSymbol: z.enum(CRYPTO_HOLDING_SYMBOLS), quantity: z.number().positive().max(1e9) }),
  z.object({
    kind: z.literal('certificate'),
    ...common,
    /** The bank. */
    label: z.string().trim().min(1).max(60),
    costMinor: z.number().int().positive().max(1e13),
    rateBps: z.number().int().min(1).max(10_000),
    termMonths: z.number().int().min(1).max(120),
    payout: z.enum(CERTIFICATE_PAYOUTS),
  }),
  z.object({
    kind: z.literal('fund'),
    ...common,
    /** The fund's name. */
    label: z.string().trim().min(1).max(60),
    /** Units (وثائق) owned. */
    quantity: z.number().positive().max(1e12),
    /** The latest unit price the user saw, EGP piasters (no free live source for Egyptian funds). */
    unitPriceMinor: z.number().int().positive().max(1e11),
    priceOn: z.iso.date(),
  }),
]);
export type HoldingInput = z.infer<typeof holdingInputSchema>;

const PERIOD_MONTHS: Record<Exclude<CertificatePayout, 'maturity'>, number> = { monthly: 1, quarterly: 3, yearly: 12 };

/** A date n months after `date`, keeping the day (31 Jan + 1 month → 28/29 Feb). */
export function addMonths(date: string, n: number): string {
  const { y, m, d } = parseDate(date);
  const to = shiftMonth(y, m, n);
  return clampedDate(to.y, to.m, d);
}

export type CertificateStatus = {
  maturesOn: string;
  matured: boolean;
  /** Interest paid out (or, paid at the end, built up) so far. */
  earnedMinor: number;
  /** The next interest payment, null once matured. */
  nextPayout: { date: string; amountMinor: number } | null;
  /** What it's worth today: the amount put in, plus interest built up if it's paid at the end; 0 once matured (the money is back in the bank account). */
  valueMinor: number;
};

/**
 * A certificate's payments: simple interest on the amount put in. Monthly/quarterly/yearly payouts go
 * to the bank account, so the certificate stays worth what was put in; "at maturity" builds up day
 * by day and is paid with the money at the end.
 */
export function certificateStatus(
  c: { costMinor: number; rateBps: number; termMonths: number; payout: CertificatePayout; boughtOn: string },
  today: string,
): CertificateStatus {
  const maturesOn = addMonths(c.boughtOn, c.termMonths);
  const matured = today >= maturesOn;
  const yearly = (c.costMinor * c.rateBps) / 10_000;
  if (c.payout === 'maturity') {
    const total = Math.round((yearly * c.termMonths) / 12);
    const share = Math.min(1, Math.max(0, diffDays(today, c.boughtOn) / diffDays(maturesOn, c.boughtOn)));
    const earned = Math.round(total * share);
    return {
      maturesOn,
      matured,
      earnedMinor: earned,
      nextPayout: matured ? null : { date: maturesOn, amountMinor: total },
      valueMinor: matured ? 0 : c.costMinor + earned,
    };
  }
  const every = PERIOD_MONTHS[c.payout];
  const amount = Math.round((yearly * every) / 12);
  const count = Math.floor(c.termMonths / every);
  let paid = 0;
  let next: CertificateStatus['nextPayout'] = null;
  for (let k = 1; k <= count; k++) {
    const date = addMonths(c.boughtOn, k * every);
    if (date <= today) paid++;
    else {
      next = { date, amountMinor: amount };
      break;
    }
  }
  return { maturesOn, matured, earnedMinor: paid * amount, nextPayout: matured ? null : next, valueMinor: matured ? 0 : c.costMinor };
}

/** Latest closes by market symbol (GOLD24_EGP, USD_EGP, BTC_USDT…), in each market's currency. */
export type PriceBook = Record<string, { close: number; date: string } | undefined>;

export type HoldingValue = { valueMinor: number | null; priceDate: string | null };

/** Today's worth in EGP piasters, from the latest prices. Null when a needed price is missing. */
export function valueHolding(h: HoldingInput, prices: PriceBook, today: string): HoldingValue {
  const usd = prices.USD_EGP;
  switch (h.kind) {
    case 'gold': {
      const g24 = prices.GOLD24_EGP;
      if (!g24) return { valueMinor: null, priceDate: null };
      return { valueMinor: Math.round((h.milligrams / 1000) * g24.close * (h.karat / 24) * 100), priceDate: g24.date };
    }
    case 'silver': {
      const s = prices.SILVER999_EGP;
      if (!s) return { valueMinor: null, priceDate: null };
      return { valueMinor: Math.round((h.milligrams / 1000) * s.close * silverShare(h.fineness) * 100), priceDate: s.date };
    }
    case 'stock':
    case 'fx': {
      const p = prices[h.assetSymbol];
      return p ? { valueMinor: Math.round(h.quantity * p.close * 100), priceDate: p.date } : { valueMinor: null, priceDate: null };
    }
    case 'crypto': {
      const p = prices[h.assetSymbol];
      if (!p || !usd) return { valueMinor: null, priceDate: null };
      return { valueMinor: Math.round(h.quantity * p.close * usd.close * 100), priceDate: p.date < usd.date ? p.date : usd.date };
    }
    case 'certificate':
      return { valueMinor: certificateStatus(h, today).valueMinor, priceDate: today };
    case 'fund':
      return { valueMinor: Math.round(h.quantity * h.unitPriceMinor), priceDate: h.priceOn };
  }
}

/** Selling all or part of something (or breaking a certificate early). */
export const sellInputSchema = z.object({
  soldOn: z.iso.date(),
  /** What came back, EGP piasters (after the shop's or bank's cut). */
  amountMinor: z.number().int().min(0).max(1e13),
  /** The account the money went into (EGP only); null = cash the app doesn't track. */
  toAccountId: z.uuid().nullable().default(null),
  /**
   * How much was sold, when not all of it: milligrams for gold, units for dollars, crypto and funds.
   * A certificate is always sold whole.
   */
  part: z.number().positive().max(1e12).optional(),
});
export type SellInput = z.infer<typeof sellInputSchema>;

export type HoldingSale = { soldOn: string; amountMinor: number; toAccountId: string | null };

/** How much of a holding there is, in the unit `part` uses (null for a certificate). */
export function holdingAmountUnits(h: HoldingInput): number | null {
  if (h.kind === 'gold' || h.kind === 'silver') return h.milligrams;
  if (h.kind === 'certificate') return null;
  return h.quantity;
}

export type HoldingDto = HoldingInput & {
  id: string;
  /** Set once sold: then value is 0 and gain is what came back − cost (+ interest received). */
  sale: HoldingSale | null;
  valueMinor: number | null;
  /** Value + interest received − cost. Null without a price. */
  gainMinor: number | null;
  priceDate: string | null;
  certificate: CertificateStatus | null;
};

export type HoldingsOverview = {
  items: HoldingDto[];
  /** Sum of the items that have a price, EGP piasters. */
  totalValueMinor: number;
  totalCostMinor: number;
  /** Sum of each item's gain (certificate interest received included), for the items with a price. */
  totalGainMinor: number;
  /** Items left out of the total for lack of a price. */
  unpricedCount: number;
  /** What was sold, newest first, and the gain made on it. */
  sold: HoldingDto[];
  realizedGainMinor: number;
};

/** Value and gain for one holding (interest received counts as gain for a certificate). */
export function holdingDto(
  id: string,
  h: HoldingInput,
  prices: PriceBook,
  today: string,
  sale: HoldingSale | null = null,
): HoldingDto {
  if (sale) {
    // Interest already paid out before the sale counts too (a certificate broken early).
    const status = h.kind === 'certificate' ? certificateStatus(h, sale.soldOn) : null;
    const received = status && h.kind === 'certificate' && h.payout !== 'maturity' ? status.earnedMinor : 0;
    return { ...h, id, sale, valueMinor: 0, gainMinor: sale.amountMinor + received - h.costMinor, priceDate: sale.soldOn, certificate: null };
  }
  const { valueMinor, priceDate } = valueHolding(h, prices, today);
  const certificate = h.kind === 'certificate' ? certificateStatus(h, today) : null;
  const received = certificate && h.kind === 'certificate' && h.payout !== 'maturity' ? certificate.earnedMinor : 0;
  // Paid at the end: the built-up interest is already in the value; once matured, the money is back.
  const gainMinor =
    certificate && certificate.matured
      ? certificate.earnedMinor
      : valueMinor === null
        ? null
        : valueMinor + received - h.costMinor;
  return { ...h, id, sale: null, valueMinor, gainMinor, priceDate, certificate };
}

/**
 * A certificate's yearly rate against inflation: the real gain is (1 + rate) / (1 + inflation) − 1,
 * so 22% with 13.5% inflation is about 7.5% more buying power a year.
 */
export function realReturnBps(rateBps: number, inflationBps: number): number {
  return Math.round(((1 + rateBps / 10_000) / (1 + inflationBps / 10_000) - 1) * 10_000);
}

export type PastReturn = {
  symbol: string;
  name: string;
  /** Change over the same length of time, ending at the latest price. Null without enough history. */
  returnBps: number | null;
  fromDate: string | null;
  /** First saved day, to say how long until there's enough history. */
  historySince: string | null;
};

export type CertificateComparison = {
  rateBps: number;
  termMonths: number;
  /** The certificate's total over its term (simple interest). */
  termReturnBps: number;
  inflationBps: number | null;
  realYearlyBps: number | null;
  past: PastReturn[];
};
