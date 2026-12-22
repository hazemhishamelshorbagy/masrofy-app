import { z } from 'zod';

import { CURRENCY_CODES } from './currencies';
import { addDays, diffDays, diffMonths, monthKey } from './dates';

/**
 * Zakat on money (zakat al-mal), as an ESTIMATE the app always labels "confirm with a scholar".
 *   nisab     = 85 g of gold × today's price per gram (karat is a setting, default 21K)
 *   zakatable = accounts + other assets (gold, certificates, stocks, crypto, money owed to you…)
 *               − debts due now (this month's installments, a credit card's whole balance)
 *               + zakat already paid this year (it left the accounts but was part of the wealth)
 *   due       = 2.5% of zakatable, when it is at least the nisab
 *   hawl      = a lunar year (354 days) from the day the user's money first reached the nisab
 * The user enters the gold price and the hawl start date: the app has no gold price feed yet,
 * and it can't know from its own data when the money first reached the nisab.
 */

export const NISAB_GOLD_GRAMS = 85;
export const HAWL_DAYS = 354;
/** 2.5% = one fortieth. */
export const ZAKAT_DIVISOR = 40;
export const GOLD_KARATS = [24, 21, 18] as const;
export type GoldKarat = (typeof GOLD_KARATS)[number];
export const NISAB_KARATS = [21, 24] as const;
export type NisabKarat = (typeof NISAB_KARATS)[number];

export const ZAKAT_ASSET_KINDS = [
  'gold',
  'certificates',
  'stocks',
  'crypto',
  'receivable',
  'business',
  'cash',
  'other',
] as const;
export type ZakatAssetKind = (typeof ZAKAT_ASSET_KINDS)[number];

const positiveMinor = z.number().int().positive().refine(Number.isSafeInteger, 'Amount is too large');
const karat = <T extends readonly number[]>(values: T) =>
  z.number().int().refine((k): k is T[number] => values.includes(k), 'Unknown karat');

export const zakatProfileInputSchema = z.object({
  nisabKarat: karat(NISAB_KARATS).default(21),
  /** Price of one gram of 21K gold (the price Egyptian gold shops quote), in EGP minor units. */
  goldPrice21Minor: positiveMinor,
  /** The day that price is from: shown so the user knows when to update it. */
  goldPriceDate: z.iso.date(),
  /** The day the user's money first reached the nisab. Null = not set yet. */
  hawlStartDate: z.iso.date().nullable().default(null),
  /** Subtract this month's installments and a card's balance (debts due now). */
  subtractDueDebts: z.boolean().default(true),
});
export type ZakatProfileInput = z.infer<typeof zakatProfileInputSchema>;
export type ZakatProfile = ZakatProfileInput & { nisabKarat: NisabKarat };

const label = z.string().trim().max(60);
export const zakatAssetInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('gold'),
    label: label.optional(),
    /** Grams × 1000, so 12.5 g = 12500 (no decimals stored). */
    milligrams: z.number().int().positive().max(100_000_000),
    karat: karat(GOLD_KARATS),
  }),
  z.object({
    kind: z.enum(ZAKAT_ASSET_KINDS.filter((k) => k !== 'gold') as [Exclude<ZakatAssetKind, 'gold'>, ...Exclude<ZakatAssetKind, 'gold'>[]]),
    label: label.min(1),
    currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
    valueMinor: positiveMinor,
  }),
]);
export type ZakatAssetInput = z.infer<typeof zakatAssetInputSchema>;

/** An asset as the API returns it, with its value in the base currency (null = unknown). */
export type ZakatAsset = {
  id: string;
  kind: ZakatAssetKind;
  label: string | null;
  milligrams: number | null;
  karat: GoldKarat | null;
  currency: string | null;
  valueMinor: number | null;
  baseValueMinor: number | null;
};

export const zakatPaymentInputSchema = z.object({
  amountMinor: positiveMinor,
  /** With an account, the payment is also recorded as an expense (Charity) from it. */
  accountId: z.uuid().optional(),
  recipient: z.string().trim().max(80).optional(),
  paidAt: z.iso.datetime({ offset: true }).optional(),
});
export type ZakatPaymentInput = z.infer<typeof zakatPaymentInputSchema>;
export type ZakatPayment = {
  id: string;
  amountMinor: number;
  recipient: string | null;
  paidAt: string;
  transactionId: string | null;
};

// ─── Calculations ────────────────────────────────────────────────────────────

/** Gold prices are quoted for 21K in Egypt; other karats follow their purity. */
export function goldPricePerGram(price21Minor: number, k: number): number {
  return Math.round((price21Minor * k) / 21);
}

export function goldValue(milligrams: number, k: number, price21Minor: number): number {
  return Math.round((milligrams * goldPricePerGram(price21Minor, k)) / 1000);
}

export function nisabMinor(price21Minor: number, k: NisabKarat): number {
  return NISAB_GOLD_GRAMS * goldPricePerGram(price21Minor, k);
}

export type HawlDates = {
  /** When this zakat year started (the start date, or its last anniversary). */
  periodStart: string;
  /** The next zakat day (today counts). */
  dueDate: string;
  daysHeld: number;
  /** 0–100: how far through the zakat year. */
  percent: number;
};

/** Where today falls in the lunar zakat year that began on `start`. */
export function hawlDates(start: string, today: string): HawlDates {
  const since = diffDays(today, start);
  let years = since <= 0 ? 0 : Math.floor(since / HAWL_DAYS);
  // On the zakat day itself, it is due today: don't jump to next year yet.
  if (years > 0 && since % HAWL_DAYS === 0) years -= 1;
  const periodStart = addDays(start, years * HAWL_DAYS);
  const daysHeld = Math.max(0, diffDays(today, periodStart));
  return {
    periodStart,
    dueDate: addDays(periodStart, HAWL_DAYS),
    daysHeld,
    percent: Math.min(100, Math.round((daysHeld / HAWL_DAYS) * 100)),
  };
}

/** Debts due now: this month's installment, or a credit card's whole balance. */
export function debtsDueNow(debts: { kind: string; instalmentMinor: number; remainingMinor: number }[]): number {
  return debts.reduce(
    (sum, d) => sum + (d.kind === 'credit_card' ? d.remainingMinor : Math.min(d.instalmentMinor, d.remainingMinor)),
    0,
  );
}

export type ZakatEstimate = {
  nisabMinor: number | null;
  accountsMinor: number;
  assetsMinor: number;
  debtsDueMinor: number;
  zakatableMinor: number;
  /** Null when the gold price isn't set (no nisab to compare with). */
  aboveNisab: boolean | null;
  dueMinor: number;
  paidMinor: number;
  leftMinor: number;
  hawl: HawlDates | null;
  /** To have the rest ready by the zakat day. */
  monthlySetAsideMinor: number;
};

export function zakatEstimate(input: {
  accountsMinor: number;
  assetsMinor: number;
  debtsDueMinor: number;
  nisabMinor: number | null;
  paidMinor: number;
  hawl: HawlDates | null;
  today: string;
}): ZakatEstimate {
  // Zakat already paid this year left the accounts, but it was part of the wealth: add it back,
  // so paying doesn't shrink the amount due.
  const zakatable = Math.max(0, input.accountsMinor + input.assetsMinor - input.debtsDueMinor + input.paidMinor);
  const aboveNisab = input.nisabMinor === null ? null : zakatable >= input.nisabMinor;
  const due = aboveNisab ? Math.ceil(zakatable / ZAKAT_DIVISOR) : 0;
  const left = Math.max(0, due - input.paidMinor);
  const monthsLeft = input.hawl ? Math.max(1, diffMonths(monthKey(input.hawl.dueDate), monthKey(input.today))) : 1;
  return {
    nisabMinor: input.nisabMinor,
    accountsMinor: input.accountsMinor,
    assetsMinor: input.assetsMinor,
    debtsDueMinor: input.debtsDueMinor,
    zakatableMinor: zakatable,
    aboveNisab,
    dueMinor: due,
    paidMinor: input.paidMinor,
    leftMinor: left,
    hawl: input.hawl,
    monthlySetAsideMinor: left > 0 && input.hawl ? Math.ceil(left / monthsLeft) : 0,
  };
}

/** GET /zakat */
export type ZakatOverview = {
  today: string;
  baseCurrency: string;
  enabled: boolean;
  profile: ZakatProfile | null;
  assets: ZakatAsset[];
  /** Holdings (gold, dollars, crypto, certificates the user bought), counted automatically. */
  holdingsMinor: number;
  payments: ZakatPayment[];
  estimate: ZakatEstimate;
  /** Currencies with no exchange rate: those amounts are left out. */
  missingRates: string[];
  /** Giving this calendar year: zakat paid, and other charity expenses (sadaqa). */
  giving: { year: number; zakatMinor: number; sadaqaMinor: number };
};
