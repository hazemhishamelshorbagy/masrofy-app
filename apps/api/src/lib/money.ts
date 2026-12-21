import { AppError } from './errors';

/** Prisma returns BIGINT as bigint; the API speaks plain numbers (safe integers only). */
export function toNumber(value: bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new AppError(500, 'AMOUNT_OVERFLOW', 'Amount is too large');
  return n;
}

export function toNumberOrNull(value: bigint | null): number | null {
  return value === null ? null : toNumber(value);
}

/** Exchange rates are kept as exact decimal strings, e.g. "50.25". */
export function decimalToString(value: { toFixed: () => string } | null): string | null {
  return value === null ? null : value.toFixed();
}

/** "2026-12-21T10:00:00+02:00" → the calendar date as a Date at 00:00 UTC (for DATE columns). */
export function toDateOnly(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
}
