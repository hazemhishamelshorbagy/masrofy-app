import { normalizeDigits } from '@masrofy/shared';

/**
 * Turn what the user typed into plan values. Each returns null when the text is not valid,
 * so forms can show a message. Arabic digits (٢٥) work everywhere.
 */

/** "25" → 25. Day of the month, 1–31. */
export function parseDay(text: string): number | null {
  const cleaned = normalizeDigits(text.trim());
  if (!/^\d{1,2}$/.test(cleaned)) return null;
  const day = Number(cleaned);
  return day >= 1 && day <= 31 ? day : null;
}

/** "5" → 5. A whole number between min and max. */
export function parseWhole(text: string, min: number, max: number): number | null {
  const cleaned = normalizeDigits(text.trim());
  if (!/^\d{1,4}$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n >= min && n <= max ? n : null;
}

/** "2027-2" or "2027-02" → "2027-02". */
export function parseMonth(text: string): string | null {
  const match = /^(\d{4})-(\d{1,2})$/.exec(normalizeDigits(text.trim()));
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return `${match[1]}-${String(month).padStart(2, '0')}`;
}

/** "2027-12-20" → "2027-12-20" (a real calendar date). */
export function parseDateInput(text: string): string | null {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalizeDigits(text.trim()));
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${match[1]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** The month n months from a "YYYY-MM-DD" date: ("2027-01-10", 1) → "2027-02". */
export function monthFrom(date: string, n = 0): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** "22.5" or "٢٢٫٥" (percent a year) → 2250 basis points. Empty → null. Undefined when not a valid percent. */
export function parsePercent(text: string, max = 100): number | null | undefined {
  const cleaned = normalizeDigits(text.trim()).replace('٫', '.').replace(',', '.').replace('%', '').trim();
  if (cleaned === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return undefined;
  const bps = Math.round(Number(cleaned) * 100);
  return bps <= max * 100 ? bps : undefined;
}

/** 2250 → "22.5" (for pre-filling a form). */
export function bpsToInput(bps: number | null | undefined): string {
  return bps === null || bps === undefined ? '' : String(bps / 100);
}
