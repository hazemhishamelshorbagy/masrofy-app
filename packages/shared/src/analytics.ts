import { z } from 'zod';

export const monthQuerySchema = z.object({
  /** "2026-12". Default: this month (in Egypt). */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});

/** GET /analytics/spending?month=2026-12 — all spending (bills included), net of refunds. */
export type SpendingAnalytics = {
  month: string;
  baseCurrency: string;
  totalMinor: number;
  /** Same days of last month, to compare fairly mid-month (1–21 Dec vs 1–21 Nov). */
  previousSameDaysMinor: number;
  previousTotalMinor: number;
  incomeMinor: number;
  /** Biggest first. */
  byCategory: { categoryId: string; totalMinor: number; count: number }[];
  /** One entry per day of the month (0 when nothing was spent). */
  daily: { date: string; totalMinor: number }[];
};
