import { z } from 'zod';

/**
 * Deleting the account for good: type your email to show you mean it, and your password if the
 * account has one (Google-only accounts have none).
 */
export const deleteAccountSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200).optional(),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

export const EXPORT_FORMATS = ['json', 'csv'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** A spreadsheet cell: quoted when needed, and text that a spreadsheet would run as a formula is made plain. */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  // =, +, -, @ (and tab / return) at the start make Excel or Sheets treat text as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvRow = (cells: (string | number | null | undefined)[]) => cells.map(csvCell).join(',');

/** 123456 minor units with 2 digits → "1234.56"; negative and 0-digit currencies too. */
export function minorToPlain(minor: number, digits = 2): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  if (digits === 0) return `${sign}${abs}`;
  const base = 10 ** digits;
  return `${sign}${Math.floor(abs / base)}.${String(abs % base).padStart(digits, '0')}`;
}
