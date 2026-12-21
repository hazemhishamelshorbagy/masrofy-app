import type { CompleteOnboardingInput, Dashboard, TransactionPage, User } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moneyKeys } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export function useDashboard() {
  return useQuery({
    queryKey: moneyKeys.dashboard,
    queryFn: () => apiRequest<{ dashboard: Dashboard }>('/dashboard').then((r) => r.dashboard),
  });
}

/** The last few transactions for Home. */
export function useRecentTransactions(limit = 5) {
  return useQuery({
    queryKey: [...moneyKeys.transactions, 'recent', limit],
    queryFn: () => apiRequest<TransactionPage>(`/transactions?limit=${limit}`).then((r) => r.items),
  });
}

/** Finish onboarding. The caller decides when to put the returned user in the store. */
export function useCompleteOnboarding() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CompleteOnboardingInput) =>
      apiRequest<{ user: User }>('/onboarding/complete', { method: 'POST', body: input }).then((r) => r.user),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: moneyKeys.dashboard }),
        client.invalidateQueries({ queryKey: moneyKeys.accounts }),
        client.invalidateQueries({ queryKey: moneyKeys.netWorth }),
      ]),
  });
}
