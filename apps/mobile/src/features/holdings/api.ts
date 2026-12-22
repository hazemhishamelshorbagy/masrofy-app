import type { CertificateComparison, HoldingDto, HoldingInput, HoldingsOverview, SellInput } from '@masrofy/shared';
import { useMutation, useQuery } from '@tanstack/react-query';

import { moneyKeys, useInvalidateMoney } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export function useHoldings() {
  return useQuery({
    queryKey: moneyKeys.holdings,
    queryFn: () => apiRequest<{ holdings: HoldingsOverview }>('/holdings').then((r) => r.holdings),
  });
}

/** Holdings change net worth, zakat and chances, and buying or selling moves account balances. */
const useInvalidateHoldings = useInvalidateMoney;

export function useSaveHolding(id?: string) {
  const invalidate = useInvalidateHoldings();
  return useMutation({
    mutationFn: (input: HoldingInput) =>
      apiRequest<{ item: HoldingDto }>(id ? `/holdings/${id}` : '/holdings', { method: id ? 'PUT' : 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export function useDeleteHolding() {
  const invalidate = useInvalidateHoldings();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/holdings/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

/** Sell all or part (`part` in milligrams or units). */
export function useSellHolding(id: string) {
  const invalidate = useInvalidateHoldings();
  return useMutation({
    mutationFn: (input: SellInput) => apiRequest<{ item: HoldingDto }>(`/holdings/${id}/sell`, { method: 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export function useUnsellHolding() {
  const invalidate = useInvalidateHoldings();
  return useMutation({
    mutationFn: (id: string) => apiRequest<{ item: HoldingDto }>(`/holdings/${id}/unsell`, { method: 'POST' }),
    onSuccess: invalidate,
  });
}

/** Compare a certificate's yearly rate with inflation and with gold and the dollar over the same time. */
export function useCompareCertificate(input: { rateBps: number; termMonths: number } | null) {
  return useQuery({
    queryKey: ['invest', 'compare', input],
    queryFn: () =>
      apiRequest<{ comparison: CertificateComparison }>(
        `/invest/compare-certificate?rateBps=${input!.rateBps}&termMonths=${input!.termMonths}`,
      ).then((r) => r.comparison),
    enabled: input !== null,
  });
}
