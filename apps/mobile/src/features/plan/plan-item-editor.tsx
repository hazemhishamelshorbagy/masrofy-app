import type { GoalType } from '@masrofy/shared';
import { router } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';

import { type PlanInput, type PlanKind, useBillTemplates, useDeletePlanItem, usePlan, useSavePlanItem } from './api';
import { BillForm } from './forms/bill-form';
import { DebtForm } from './forms/debt-form';
import { GameyaForm } from './forms/gameya-form';
import { GoalForm } from './forms/goal-form';
import { IncomeForm } from './forms/income-form';
import { SinkingFundForm } from './forms/sinking-fund-form';

type Props = {
  kind: PlanKind;
  /** Undefined = a new item. */
  id?: string;
  templateId?: string;
  goalType?: GoalType;
  goalTargetMinor?: number;
};

/** Add or edit one plan item, of any kind. Goes back after saving or deleting. */
export function PlanItemEditor({ kind, id, templateId, goalType, goalTargetMinor }: Props) {
  const { t } = useTranslation();
  const { data: plan } = usePlan();
  const { data: templates } = useBillTemplates();
  const save = useSavePlanItem(kind, id);
  const remove = useDeletePlanItem(kind);
  const errorMessage = useMoneyErrorMessage();

  if (!plan || (templateId && !templates)) return <ActivityIndicator />;
  const item = id ? plan[kind].find((i) => i.id === id) : undefined;
  if (id && !item) return <ActivityIndicator />;

  const common = {
    saving: save.isPending,
    error: errorMessage(save.error ?? remove.error),
    onSubmit: (input: PlanInput[PlanKind]) => save.mutate(input as never, { onSuccess: () => router.back() }),
    onDelete: id
      ? async () => {
          if (await confirmAsync(t('common.confirmDelete'), t('common.delete'), t('common.cancel'))) {
            remove.mutate(id, { onSuccess: () => router.back() });
          }
        }
      : undefined,
  };

  switch (kind) {
    case 'incomes':
      return <IncomeForm {...common} item={plan.incomes.find((i) => i.id === id)} />;
    case 'bills':
      return (
        <BillForm
          {...common}
          item={plan.bills.find((i) => i.id === id)}
          template={templates?.find((tpl) => tpl.id === templateId)}
        />
      );
    case 'debts':
      return <DebtForm {...common} item={plan.debts.find((i) => i.id === id)} />;
    case 'gameyas':
      return <GameyaForm {...common} item={plan.gameyas.find((i) => i.id === id)} />;
    case 'goals':
      return (
        <GoalForm
          {...common}
          item={plan.goals.find((i) => i.id === id)}
          preset={goalType ? { type: goalType, targetMinor: goalTargetMinor } : undefined}
        />
      );
    case 'sinkingFunds':
      return <SinkingFundForm {...common} item={plan.sinkingFunds.find((i) => i.id === id)} />;
  }
}
