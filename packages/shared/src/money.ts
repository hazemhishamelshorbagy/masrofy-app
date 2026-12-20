import { type CurrencyCode, minorDigits } from './currencies';

/** An amount in integer minor units (e.g. piasters) plus its currency. Never a float. */
export type Money = { amountMinor: number; currency: CurrencyCode };

const ARABIC_INDIC_ZERO = 0x0660; // '٠'
const EASTERN_ARABIC_INDIC_ZERO = 0x06f0; // '۰' (Persian/Urdu digits)

/** Turn Arabic-Indic digits into Western digits: '١٢٣' → '123'. */
export function normalizeDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const zero = code >= EASTERN_ARABIC_INDIC_ZERO ? EASTERN_ARABIC_INDIC_ZERO : ARABIC_INDIC_ZERO;
    return String(code - zero);
  });
}

/**
 * Parse what the user typed into minor units.
 * Accepts Western and Arabic-Indic digits and `.`, `٫` or `,` as the decimal separator.
 * Returns null for empty, negative, zero, malformed input, or too many decimals.
 *   parseAmount('12.5', 'EGP')  → 1250
 *   parseAmount('١٢٫٥', 'EGP')  → 1250
 */
export function parseAmount(input: string, currency: CurrencyCode): number | null {
  const digits = minorDigits(currency);
  const cleaned = normalizeDigits(input.trim()).replace(/[\s\u00A0\u066C]/g, '');
  if (cleaned === '') return null;

  const match = /^(\d+)(?:[.,\u066B](\d*))?$/.exec(cleaned);
  if (!match) return null;

  const whole = match[1] ?? '';
  const fraction = match[2] ?? '';
  if (fraction.length > digits) return null;

  const minor = Number(whole + fraction.padEnd(digits, '0'));
  if (!Number.isSafeInteger(minor) || minor <= 0) return null;
  return minor;
}

/** Format minor units for display using Intl, e.g. 1250 EGP → "EGP 12.50". */
export function formatMoney(money: Money, locale = 'en-EG'): string {
  const digits = minorDigits(money.currency);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(money.amountMinor / 10 ** digits);
}

/** Add amounts of the SAME currency. Throws if currencies differ — never mix them. */
export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new Error(`Cannot add ${a.currency} to ${b.currency} without a conversion rate`);
  }
  return { amountMinor: a.amountMinor + b.amountMinor, currency: a.currency };
}
