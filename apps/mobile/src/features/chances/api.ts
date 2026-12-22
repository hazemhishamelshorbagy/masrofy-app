import type { ChancesOverview } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moneyKeys } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export function useChances() {
  return useQuery({
    queryKey: moneyKeys.chances,
    queryFn: () => apiRequest<{ chances: ChancesOverview }>('/chances').then((r) => r.chances),
  });
}

/** "Not now": hidden for 30 days. */
export function useDismissChance() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/chances/${encodeURIComponent(id)}/dismiss`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: moneyKeys.chances }),
  });
}

export function useRestoreChances() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<void>('/chances/dismissed', { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: moneyKeys.chances }),
  });
}
