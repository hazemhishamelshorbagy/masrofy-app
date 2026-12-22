import type { DeleteAccountInput, ExportFormat } from '@masrofy/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiRequest, apiRequestText } from '@/lib/api-client';
import { secureStorage } from '@/lib/secure-storage';
import { useAuthStore } from '@/store/auth-store';

import { saveFile } from './save-file';

/** Download everything as JSON, or the transactions as a CSV spreadsheet. */
export function useExport() {
  return useMutation({
    mutationFn: async (format: ExportFormat) => {
      const date = new Date().toISOString().slice(0, 10);
      if (format === 'csv') {
        await saveFile(`masrofy-${date}-transactions.csv`, await apiRequestText('/me/export?format=csv'), 'text/csv');
      } else {
        const data = await apiRequest<unknown>('/me/export?format=json');
        await saveFile(`masrofy-${date}.json`, JSON.stringify(data, null, 2), 'application/json');
      }
    },
  });
}

/** Delete the account for good, then forget everything on this phone. */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DeleteAccountInput) => apiRequest('/me/delete', { method: 'POST', body: input }),
    onSuccess: async () => {
      await secureStorage.clear();
      queryClient.clear();
      useAuthStore.getState().setSignedOut();
    },
  });
}
