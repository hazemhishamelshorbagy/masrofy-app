import type { Transaction, TransactionInput, TransactionPage } from '@masrofy/shared';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';

import { moneyKeys, useInvalidateMoney } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

/** Newest first, 30 at a time. `fetchNextPage` loads older ones. */
export function useTransactions() {
  return useInfiniteQuery({
    queryKey: [...moneyKeys.transactions, 'list'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      apiRequest<TransactionPage>(`/transactions?limit=30${pageParam ? `&cursor=${pageParam}` : ''}`),
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useTransaction(id: string | undefined) {
  return useQuery({
    queryKey: [...moneyKeys.transactions, 'one', id],
    queryFn: () => apiRequest<{ transaction: Transaction }>(`/transactions/${id}`).then((r) => r.transaction),
    enabled: Boolean(id),
  });
}

export function useSaveTransaction(id?: string) {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (input: TransactionInput) =>
      apiRequest<{ transaction: Transaction }>(id ? `/transactions/${id}` : '/transactions', {
        method: id ? 'PUT' : 'POST',
        body: input,
      }),
    onSuccess: invalidate,
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/transactions/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}
