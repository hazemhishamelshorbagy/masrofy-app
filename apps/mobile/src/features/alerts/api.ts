import type { AlertInput, PriceAlert } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api-client';

export const alertKeys = { all: ['alerts'] as const };

/** The watchlist. Checked against the latest prices each time it's read. */
export function useAlerts() {
  return useQuery({
    queryKey: alertKeys.all,
    queryFn: () => apiRequest<{ alerts: PriceAlert[] }>('/alerts').then((r) => r.alerts),
  });
}

function useAlertMutation<T>(fn: (input: T) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: alertKeys.all }) });
}

export const useCreateAlert = () =>
  useAlertMutation((input: AlertInput) => apiRequest<{ alert: PriceAlert }>('/alerts', { method: 'POST', body: input }));
export const useSeenAlert = () => useAlertMutation((id: string) => apiRequest(`/alerts/${id}/seen`, { method: 'POST' }));
export const useRearmAlert = () => useAlertMutation((id: string) => apiRequest(`/alerts/${id}/rearm`, { method: 'POST' }));
export const useDeleteAlert = () => useAlertMutation((id: string) => apiRequest(`/alerts/${id}`, { method: 'DELETE' }));
