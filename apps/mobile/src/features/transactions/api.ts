import type {
  BudgetAlert,
  MerchantSuggestion,
  Transaction,
  TransactionInput,
  TransactionPage,
  TransactionType,
} from '@masrofy/shared';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';

import { moneyKeys, useInvalidateMoney } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';

export type TransactionFilters = { q?: string; type?: TransactionType };

/** "?limit=30&q=seoudi&type=expense" — only the filters that are set. */
export function transactionsQuery(filters: TransactionFilters, cursor: string | null): string {
  const params = new URLSearchParams({ limit: '30' });
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.type) params.set('type', filters.type);
  if (cursor) params.set('cursor', cursor);
  return `?${params.toString()}`;
}

/** Newest first, 30 at a time. `fetchNextPage` loads older ones. */
export function useTransactions(filters: TransactionFilters = {}) {
  return useInfiniteQuery({
    queryKey: [...moneyKeys.transactions, 'list', filters],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => apiRequest<TransactionPage>(`/transactions${transactionsQuery(filters, pageParam)}`),
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** Places you paid before, with the category used last time (for quick entry). */
export function useMerchants() {
  return useQuery({
    queryKey: [...moneyKeys.transactions, 'merchants'],
    queryFn: () => apiRequest<{ merchants: MerchantSuggestion[] }>('/transactions/merchants').then((r) => r.merchants),
  });
}

/** Up to `max` known merchants that match what was typed (start of a word first). */
export function matchMerchants(all: MerchantSuggestion[], typed: string, max = 4): MerchantSuggestion[] {
  const q = typed.trim().toLowerCase();
  if (!q) return [];
  const starts = (m: MerchantSuggestion) => m.merchant.toLowerCase().split(/\s+/).some((w) => w.startsWith(q));
  return all
    .filter((m) => m.merchant.toLowerCase().includes(q) && m.merchant.toLowerCase() !== q)
    .sort((a, b) => Number(starts(b)) - Number(starts(a)))
    .slice(0, max);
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
      apiRequest<{ transaction: Transaction; alerts?: BudgetAlert[] }>(id ? `/transactions/${id}` : '/transactions', {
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
