import { type CurrencyCode, formatMoney, isCurrencyCode, minorDigits } from '@masrofy/shared';

import { deviceLocale } from '@/i18n';

/** Money for display. Locale-aware, always through the shared helper. */
export function money(amountMinor: number, currency: string): string {
  if (!isCurrencyCode(currency)) return `${amountMinor} ${currency}`;
  return formatMoney({ amountMinor, currency: currency as CurrencyCode }, deviceLocale);
}

/** The whole part of an amount, rounded down, with digit grouping and no currency: 45075 EGP → "450". */
export function wholeAmount(amountMinor: number, currency: string): string {
  const digits = isCurrencyCode(currency) ? minorDigits(currency as CurrencyCode) : 2;
  const whole = Math.floor(amountMinor / 10 ** digits);
  return new Intl.NumberFormat(deviceLocale, { maximumFractionDigits: 0 }).format(whole);
}

/** "21 Dec 2026" in the device language. */
export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat(deviceLocale, { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  );
}

/** Minor units → the text a user would type back ("1250" EGP → "12.50"). For pre-filling forms. */
export function minorToInput(amountMinor: number, digits: number): string {
  const abs = Math.abs(amountMinor);
  if (digits === 0) return String(abs);
  const s = String(abs).padStart(digits + 1, '0');
  return `${s.slice(0, -digits)}.${s.slice(-digits)}`;
}

const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');

/** A local time as ISO with offset, e.g. "2026-12-21T14:05:09+02:00" (what the API expects). */
function toLocalIso(d: Date): string {
  const offset = -d.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return `${date}T${time}${sign}${pad(offset / 60)}:${pad(offset % 60)}`;
}

/** Right now, in local time. */
export function nowIso(from = new Date()): string {
  return toLocalIso(from);
}

/** Noon of a past local day (yesterday = 1). Noon keeps the date safe from time-zone edges. */
export function localDayIso(daysAgo: number, from = new Date()): string {
  return toLocalIso(new Date(from.getFullYear(), from.getMonth(), from.getDate() - daysAgo, 12, 0, 0));
}
