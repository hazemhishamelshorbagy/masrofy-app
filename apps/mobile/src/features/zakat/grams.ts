import { normalizeDigits } from '@masrofy/shared';

/** "12.5" or "١٢٫٥" grams → 12500 milligrams. Null when it isn't a positive number (3 decimals at most). */
export function parseGrams(text: string): number | null {
  const cleaned = normalizeDigits(text.trim()).replace('٫', '.').replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) return null;
  const mg = Math.round(Number(cleaned) * 1000);
  return mg > 0 && mg <= 100_000_000 ? mg : null;
}

/** 12500 → "12.5" */
export function gramsText(milligrams: number): string {
  return String(milligrams / 1000);
}
