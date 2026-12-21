import { type Bill, FREQUENCY_MONTHS, nextDueDate } from '@masrofy/shared';

/** Things you renew: subscription and telecom categories, and the streaming / music / gym / club templates. */
const CATEGORIES = new Set(['subscriptions', 'telecom']);
const TEMPLATES = new Set(['streaming', 'music', 'gym', 'club_membership', 'home_internet', 'mobile_line']);

export function isSubscription(bill: Bill): boolean {
  return CATEGORIES.has(bill.categoryId) || (bill.templateId !== null && TEMPLATES.has(bill.templateId));
}

export type SubscriptionRow = {
  bill: Bill;
  /** What it costs per month on average (a yearly 6,000 = 500 a month). */
  monthlyMinor: number;
  yearlyMinor: number;
  nextDate: string | null;
};

export function subscriptionSummary(bills: Bill[], today: string) {
  const rows: SubscriptionRow[] = bills
    .filter((b) => isSubscription(b))
    .map((bill) => {
      const months = FREQUENCY_MONTHS[bill.frequency];
      return {
        bill,
        monthlyMinor: Math.round(bill.amountMinor / months),
        yearlyMinor: bill.amountMinor * (12 / months),
        nextDate: nextDueDate(bill, today),
      };
    })
    .sort((a, b) => Number(b.bill.isActive) - Number(a.bill.isActive) || b.monthlyMinor - a.monthlyMinor);
  const active = rows.filter((r) => r.bill.isActive);
  return {
    rows,
    monthlyMinor: active.reduce((s, r) => s + r.monthlyMinor, 0),
    yearlyMinor: active.reduce((s, r) => s + r.yearlyMinor, 0),
  };
}
