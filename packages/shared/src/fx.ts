import { type CurrencyCode, minorDigits } from './currencies';
import { normalizeDigits } from './money';

/**
 * An exchange rate is kept as a decimal STRING ("50.2500"), never a float, so no precision is lost.
 * Meaning: 1 unit of `from` = rate units of `to` (e.g. 1 USD = 50.25 EGP).
 */
export const FX_RATE_PATTERN = /^\d{1,12}(\.\d{1,10})?$/;

export function isValidRate(rate: string): boolean {
  return FX_RATE_PATTERN.test(rate) && /[1-9]/.test(rate);
}

/** Accepts what a user types ("٥٠٫٢٥", "50,25") and returns a clean rate string, or null. */
export function parseRate(input: string): string | null {
  const cleaned = normalizeDigits(input.trim()).replace(/[,\u066B]/, '.');
  return isValidRate(cleaned) ? cleaned : null;
}

function rateToFraction(rate: string): { num: bigint; den: bigint } {
  const [whole = '0', frac = ''] = rate.split('.');
  return { num: BigInt(whole + frac), den: 10n ** BigInt(frac.length) };
}

/**
 * Convert an amount in minor units from one currency to another with integer math only.
 * Rounds half up (0.5 piaster → 1 piaster). Works across different minor digits (EGP 2, KWD 3).
 *   convertMinor(2000, 'USD', 'EGP', '50.25') → 100500   (20.00 USD → 1005.00 EGP)
 */
export function convertMinor(amountMinor: number, from: CurrencyCode, to: CurrencyCode, rate: string): number {
  if (!isValidRate(rate)) throw new Error(`Invalid exchange rate: ${rate}`);
  if (!Number.isSafeInteger(amountMinor)) throw new Error('Amount must be a safe integer');
  const { num, den } = rateToFraction(rate);
  const sign = amountMinor < 0 ? -1n : 1n;
  const amount = BigInt(Math.abs(amountMinor));

  const numerator = amount * num * 10n ** BigInt(minorDigits(to));
  const denominator = den * 10n ** BigInt(minorDigits(from));
  const rounded = (numerator * 2n + denominator) / (denominator * 2n); // half up

  const result = Number(sign * rounded);
  if (!Number.isSafeInteger(result)) throw new Error('Converted amount is too large');
  return result;
}
