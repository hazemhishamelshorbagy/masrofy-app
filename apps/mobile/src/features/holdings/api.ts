import type { CertificateComparison, HoldingDto, HoldingInput, HoldingsOverview } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moneyKeys } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export function useHoldings() {
  return useQuery({
    queryKey: moneyKeys.holdings,
    queryFn: () => apiRequest<{ holdings: HoldingsOverview }>('/holdings').then((r) => r.holdings),
  });
}

/** Holdings change net worth, zakat and chances too. */
function useInvalidateHoldings() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      [moneyKeys.holdings, moneyKeys.netWorth, moneyKeys.zakat, moneyKeys.chances].map((queryKey) => client.invalidateQueries({ queryKey })),
    );
}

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
