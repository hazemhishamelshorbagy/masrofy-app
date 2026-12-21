import { useQuery } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api-client';

export type Category = { id: string; name: string; icon: string; color: string; kind: 'expense' | 'bill' | 'income' };

/** Default + user categories. They rarely change, so keep them for an hour. */
export function useCategories() {
  return useQuery({
    queryKey: ['reference', 'categories'],
    queryFn: () => apiRequest<{ categories: Category[] }>('/reference/categories').then((r) => r.categories),
    staleTime: 60 * 60 * 1000,
  });
}
