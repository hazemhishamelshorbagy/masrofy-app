import type { Bill, SpendingAnalytics } from '@masrofy/shared';
import { useQuery } from '@tanstack/react-query';

import { moneyKeys } from '@/features/accounts/api';
import { planKey } from '@/features/plan/api';
import { apiRequest } from '@/lib/api-client';

/** Spending of one month ("2026-12"): total, by category, by day. */
export function useSpendingAnalytics(month: string) {
  return useQuery({
    queryKey: [...moneyKeys.analytics, month],
    queryFn: () =>
      apiRequest<{ analytics: SpendingAnalytics }>(`/analytics/spending?month=${month}`).then((r) => r.analytics),
  });
}

export type UpcomingBill = { bill: Bill; dueDate: string; inDays: number };

/** Bills due in the next `days` days. Reloads when the plan changes. */
export function useUpcomingBills(days = 7) {
  return useQuery({
    queryKey: [...planKey, 'upcoming', days],
    queryFn: () => apiRequest<{ upcoming: UpcomingBill[] }>(`/bills/upcoming?days=${days}`).then((r) => r.upcoming),
  });
}
