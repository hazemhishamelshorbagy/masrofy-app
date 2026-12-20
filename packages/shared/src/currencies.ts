/**
 * Supported currencies and how many minor-unit digits each one has.
 * EGP: 1 pound = 100 piasters → 2 digits. KWD: 1 dinar = 1000 fils → 3 digits.
 * The API seeds the `currencies` table from this same list, so both sides agree.
 */
export const CURRENCIES = {
  EGP: { minorDigits: 2, name: 'Egyptian Pound' },
  USD: { minorDigits: 2, name: 'US Dollar' },
  EUR: { minorDigits: 2, name: 'Euro' },
  GBP: { minorDigits: 2, name: 'British Pound' },
  SAR: { minorDigits: 2, name: 'Saudi Riyal' },
  AED: { minorDigits: 2, name: 'UAE Dirham' },
  QAR: { minorDigits: 2, name: 'Qatari Riyal' },
  KWD: { minorDigits: 3, name: 'Kuwaiti Dinar' },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export const DEFAULT_CURRENCY: CurrencyCode = 'EGP';

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function isCurrencyCode(value: string): value is CurrencyCode {
  return Object.prototype.hasOwnProperty.call(CURRENCIES, value);
}

export function minorDigits(currency: CurrencyCode): number {
  return CURRENCIES[currency].minorDigits;
}
