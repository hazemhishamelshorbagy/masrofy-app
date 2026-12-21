import type { Budget, BudgetInput } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moneyKeys } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export function useBudget() {
  return useQuery({
    queryKey: moneyKeys.budget,
    queryFn: () => apiRequest<{ budget: Budget }>('/budgets/current').then((r) => r.budget),
  });
}

export function useSaveBudget() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: BudgetInput) =>
      apiRequest<{ budget: Budget }>('/budgets/current', { method: 'PUT', body: input }).then((r) => r.budget),
    onSuccess: (budget) => client.setQueryData(moneyKeys.budget, budget),
  });
}
