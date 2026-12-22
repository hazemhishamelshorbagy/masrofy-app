import type { Account, CreateAccountInput, NetWorth, UpdateAccountInput } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api-client';

export const moneyKeys = {
  accounts: ['accounts'] as const,
  netWorth: ['net-worth'] as const,
  transactions: ['transactions'] as const,
  dashboard: ['dashboard'] as const,
  analytics: ['analytics'] as const,
  budget: ['budget'] as const,
  savings: ['savings'] as const,
  zakat: ['zakat'] as const,
  chances: ['chances'] as const,
  holdings: ['holdings'] as const,
};

/** After any money change, these screens must reload. */
export function useInvalidateMoney() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: moneyKeys.accounts }),
      client.invalidateQueries({ queryKey: moneyKeys.netWorth }),
      client.invalidateQueries({ queryKey: moneyKeys.transactions }),
      client.invalidateQueries({ queryKey: moneyKeys.dashboard }),
      client.invalidateQueries({ queryKey: moneyKeys.analytics }),
      client.invalidateQueries({ queryKey: moneyKeys.budget }),
      client.invalidateQueries({ queryKey: moneyKeys.savings }),
      client.invalidateQueries({ queryKey: moneyKeys.zakat }),
      client.invalidateQueries({ queryKey: moneyKeys.chances }),
      client.invalidateQueries({ queryKey: moneyKeys.holdings }),
    ]);
}

export function useAccounts(includeArchived = false) {
  return useQuery({
    queryKey: [...moneyKeys.accounts, { includeArchived }],
    queryFn: () =>
      apiRequest<{ accounts: Account[] }>(`/accounts?includeArchived=${includeArchived}`).then((r) => r.accounts),
  });
}

export function useNetWorth() {
  return useQuery({
    queryKey: moneyKeys.netWorth,
    queryFn: () => apiRequest<{ netWorth: NetWorth }>('/net-worth').then((r) => r.netWorth),
  });
}

export function useSaveAccount(id?: string) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: CreateAccountInput | UpdateAccountInput) =>
      id
        ? apiRequest<{ account: Account }>(`/accounts/${id}`, { method: 'PATCH', body: input })
        : apiRequest<{ account: Account }>('/accounts', { method: 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export function useDeleteAccount() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/accounts/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}
