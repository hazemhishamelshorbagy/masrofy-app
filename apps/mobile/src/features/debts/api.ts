import type { DebtPayment, DebtPaymentInput } from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useInvalidateMoney } from '@/features/accounts/api';
import { planKey } from '@/features/plan/api';
import { apiRequest } from '@/lib/api-client';

const paymentsKey = (debtId: string) => [...planKey, 'debt-payments', debtId];

export function useDebtPayments(debtId: string) {
  return useQuery({
    queryKey: paymentsKey(debtId),
    queryFn: () => apiRequest<{ payments: DebtPayment[] }>(`/debts/${debtId}/payments`).then((r) => r.payments),
  });
}

/** A payment changes the debt (plan), maybe an account (money), and the daily amount. */
function useInvalidateDebts() {
  const client = useQueryClient();
  const invalidateMoney = useInvalidateMoney();
  return () => Promise.all([client.invalidateQueries({ queryKey: planKey }), invalidateMoney()]);
}

export function usePayDebt(debtId: string) {
  const invalidate = useInvalidateDebts();
  return useMutation({
    mutationFn: (input: DebtPaymentInput) =>
      apiRequest<{ payment: DebtPayment; remainingMinor: number }>(`/debts/${debtId}/payments`, { method: 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export function useUndoDebtPayment() {
  const invalidate = useInvalidateDebts();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/debt-payments/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}
