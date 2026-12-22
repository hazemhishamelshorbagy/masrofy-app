import { diffDays } from './dates';

/**
 * Inflation view. Egypt's prices rise fast, so a goal saved over years costs more when you reach it,
 * and cash put aside buys less. The yearly rate comes from the user (the official CBE/CAPMAS figure);
 * we never guess it. Rates are basis points: 13.5% = 1350.
 */

/** Years between two dates (can be a fraction). */
export function yearsBetween(from: string, to: string): number {
  return diffDays(to, from) / 365.25;
}

const factor = (rateBps: number, years: number) => (1 + rateBps / 10_000) ** Math.max(0, years);

/** What something that costs `amount` today will likely cost after `years`. */
export function futureCost(amountMinor: number, rateBps: number, years: number): number {
  return Math.round(amountMinor * factor(rateBps, years));
}

/** What money you put aside `years` ago can still buy, in today's prices. */
export function todaysValue(amountMinor: number, rateBps: number, years: number): number {
  return Math.round(amountMinor / factor(rateBps, years));
}

export type InflationView = {
  /** The target in the prices of the target date. Null without a target date. */
  targetThenMinor: number | null;
  /** What the money saved so far can buy in today's prices. */
  savedTodayValueMinor: number;
  /** savedMinor − savedTodayValueMinor: what inflation has eaten. */
  lostMinor: number;
};

export function inflationView(
  goal: { targetMinor: number; targetDate: string | null },
  entries: { amountMinor: number; date: string }[],
  rateBps: number,
  today: string,
): InflationView {
  const saved = entries.reduce((s, e) => s + e.amountMinor, 0);
  const savedTodayValueMinor = entries.reduce(
    (s, e) => s + todaysValue(e.amountMinor, rateBps, yearsBetween(e.date, today)),
    0,
  );
  return {
    targetThenMinor:
      goal.targetDate && goal.targetDate > today
        ? futureCost(goal.targetMinor, rateBps, yearsBetween(today, goal.targetDate))
        : null,
    savedTodayValueMinor,
    lostMinor: saved - savedTodayValueMinor,
  };
}
