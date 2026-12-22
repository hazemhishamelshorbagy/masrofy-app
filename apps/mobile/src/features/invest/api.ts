import type { InvestProfile, InvestProfileInput, SafeToInvest, TodayPrices, TrackRecordRow } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moneyKeys } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

const investKey = ['invest'] as const;

export function useInvestProfile() {
  return useQuery({
    queryKey: [...investKey, 'profile'],
    queryFn: () => apiRequest<{ profile: InvestProfile; isDefault: boolean }>('/invest/profile'),
  });
}

export function useSafeToInvest() {
  return useQuery({
    queryKey: [...investKey, 'safe', ...moneyKeys.chances],
    queryFn: () => apiRequest<{ safeToInvest: SafeToInvest }>('/invest/safe-to-invest').then((r) => r.safeToInvest),
  });
}

export function useTrackRecord() {
  return useQuery({
    queryKey: [...investKey, 'track'],
    queryFn: () => apiRequest<{ trackRecord: TrackRecordRow[] }>('/invest/track-record').then((r) => r.trackRecord),
  });
}

export function useSaveInvestProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: InvestProfileInput) => apiRequest('/invest/profile', { method: 'PUT', body: input }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: investKey }),
        client.invalidateQueries({ queryKey: moneyKeys.chances }),
      ]),
  });
}

/** Today's gold, dollar and crypto prices (saved by the worker), and 21K gold for zakat. */
export function useTodayPrices() {
  return useQuery({
    queryKey: [...investKey, 'prices'],
    queryFn: () => apiRequest<TodayPrices>('/invest/prices'),
    staleTime: 10 * 60_000,
  });
}
