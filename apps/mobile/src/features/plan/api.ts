import type {
  Bill,
  BillInput,
  Debt,
  DebtInput,
  Gameya,
  GameyaInput,
  Goal,
  GoalInput,
  IncomeSource,
  IncomeSourceInput,
  Plan,
  SinkingFund,
  SinkingFundInput,
  UpdateMeInput,
  User,
} from '@masrofy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { moneyKeys } from '@/features/accounts/api';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth-store';

/** The five parts of the monthly plan, and where each one lives on the API. */
export const PLAN_KINDS = ['incomes', 'bills', 'debts', 'gameyas', 'goals', 'sinkingFunds'] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

const PATHS: Record<PlanKind, string> = {
  incomes: '/income-sources',
  bills: '/bills',
  debts: '/debts',
  gameyas: '/gameyas',
  goals: '/goals',
  sinkingFunds: '/sinking-funds',
};

export type PlanItem = {
  incomes: IncomeSource;
  bills: Bill;
  debts: Debt;
  gameyas: Gameya;
  goals: Goal;
  sinkingFunds: SinkingFund;
};
export type PlanInput = {
  incomes: IncomeSourceInput;
  bills: BillInput;
  debts: DebtInput;
  gameyas: GameyaInput;
  goals: GoalInput;
  sinkingFunds: SinkingFundInput;
};

export function isPlanKind(value: string): value is PlanKind {
  return (PLAN_KINDS as readonly string[]).includes(value);
}

export const planKey = ['plan'] as const;

export function usePlan() {
  return useQuery({ queryKey: planKey, queryFn: () => apiRequest<{ plan: Plan }>('/plan').then((r) => r.plan) });
}

function useInvalidatePlan() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: planKey }),
      client.invalidateQueries({ queryKey: moneyKeys.dashboard }),
      client.invalidateQueries({ queryKey: moneyKeys.savings }),
      client.invalidateQueries({ queryKey: moneyKeys.zakat }),
      client.invalidateQueries({ queryKey: moneyKeys.chances }),
    ]);
}

/** Create (no id) or replace (id) one plan item. */
export function useSavePlanItem<K extends PlanKind>(kind: K, id?: string) {
  const invalidate = useInvalidatePlan();
  return useMutation({
    mutationFn: (input: PlanInput[K]) =>
      apiRequest<{ item: PlanItem[K] }>(id ? `${PATHS[kind]}/${id}` : PATHS[kind], {
        method: id ? 'PUT' : 'POST',
        body: input,
      }).then((r) => r.item),
    onSuccess: invalidate,
  });
}

export function useDeletePlanItem(kind: PlanKind) {
  const invalidate = useInvalidatePlan();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`${PATHS[kind]}/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export type BillTemplate = {
  id: string;
  name: string;
  icon: string;
  categoryId: string;
  frequency: Bill['frequency'];
  isPrepaid: boolean;
  providers: string[];
};

export function useBillTemplates() {
  return useQuery({
    queryKey: ['reference', 'bill-templates'],
    queryFn: () => apiRequest<{ billTemplates: BillTemplate[] }>('/reference/bill-templates').then((r) => r.billTemplates),
    staleTime: 60 * 60 * 1000,
  });
}

/** PATCH /me (name, daily floor). Keeps the signed-in user in the store up to date. */
export function useUpdateMe() {
  const setUser = useAuthStore((s) => s.setUser);
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMeInput) =>
      apiRequest<{ user: User }>('/me', { method: 'PATCH', body: input }).then((r) => r.user),
    onSuccess: (user) => {
      setUser(user);
      return Promise.all([
        client.invalidateQueries({ queryKey: moneyKeys.dashboard }),
        client.invalidateQueries({ queryKey: moneyKeys.savings }),
        client.invalidateQueries({ queryKey: moneyKeys.zakat }),
      client.invalidateQueries({ queryKey: moneyKeys.chances }),
      ]);
    },
  });
}
