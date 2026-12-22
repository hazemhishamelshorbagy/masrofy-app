import type { ContributionInput, SavingsEntry, SavingsOverview } from '@masrofy/shared';
import { useMutation, useQuery } from '@tanstack/react-query';

import { moneyKeys, useInvalidateMoney } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export type PotKind = 'goal' | 'fund';
const potPath = (kind: PotKind, id: string) => `${kind === 'goal' ? '/goals' : '/sinking-funds'}/${id}`;

/** Goals and sinking funds with progress, reserves and the inflation view. */
export function useSavings() {
  return useQuery({
    queryKey: moneyKeys.savings,
    queryFn: () => apiRequest<{ savings: SavingsOverview }>('/savings').then((r) => r.savings),
  });
}

export function usePotEntries(kind: PotKind, id: string) {
  return useQuery({
    queryKey: [...moneyKeys.savings, 'entries', kind, id],
    queryFn: () => apiRequest<{ entries: SavingsEntry[] }>(`${potPath(kind, id)}/entries`).then((r) => r.entries),
  });
}

/** Put money aside (positive) or take it out (negative). */
export function useContribute(kind: PotKind, id: string) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: ContributionInput) =>
      apiRequest(`${potPath(kind, id)}/contributions`, { method: 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export function useRemoveContribution() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/contributions/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}
