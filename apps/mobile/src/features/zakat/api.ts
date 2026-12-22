import type { ZakatAssetInput, ZakatOverview, ZakatPaymentInput, ZakatProfileInput } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moneyKeys, useInvalidateMoney } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export function useZakat(enabled = true) {
  return useQuery({
    queryKey: moneyKeys.zakat,
    queryFn: () => apiRequest<{ zakat: ZakatOverview }>('/zakat').then((r) => r.zakat),
    enabled,
  });
}

function useInvalidateZakat() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: moneyKeys.zakat }),
      client.invalidateQueries({ queryKey: moneyKeys.chances }),
    ]);
}

export function useSaveZakatProfile() {
  const invalidate = useInvalidateZakat();
  return useMutation({
    mutationFn: (input: ZakatProfileInput) => apiRequest('/zakat/profile', { method: 'PUT', body: input }),
    onSuccess: invalidate,
  });
}

export function useSaveZakatAsset(id?: string) {
  const invalidate = useInvalidateZakat();
  return useMutation({
    mutationFn: (input: ZakatAssetInput) =>
      apiRequest(id ? `/zakat/assets/${id}` : '/zakat/assets', { method: id ? 'PUT' : 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export function useDeleteZakatAsset() {
  const invalidate = useInvalidateZakat();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/zakat/assets/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

/** A payment from an account is also an expense, so everything money-related refreshes. */
export function usePayZakat() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: ZakatPaymentInput) => apiRequest('/zakat/payments', { method: 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export function useUndoZakatPayment() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/zakat/payments/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}
