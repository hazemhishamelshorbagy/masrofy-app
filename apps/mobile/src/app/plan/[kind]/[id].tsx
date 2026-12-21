import { GOAL_TYPES, type GoalType } from '@masrofy/shared';
import { Stack, useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { isPlanKind } from '@/features/plan/api';
import { PlanItemEditor } from '@/features/plan/plan-item-editor';
import { useTranslation } from '@/i18n';

type Params = { kind: string; id: string; template?: string; goalType?: string; target?: string };

/** /plan/bills/new, /plan/incomes/<id>… Optional: ?template=rent, ?goalType=emergency&target=6000000 */
export default function PlanItemScreen() {
  const { t } = useTranslation();
  const { kind, id, template, goalType, target } = useLocalSearchParams<Params>();
  if (!isPlanKind(kind)) return <EmptyState icon="alert-circle" title={t('plan.title')} message={t('common.somethingWrong')} />;

  const isNew = id === 'new';
  const preset = GOAL_TYPES.find((g): g is GoalType => g === goalType);
  const targetMinor = target && /^\d+$/.test(target) ? Number(target) : undefined;

  return (
    <Screen keyboard edges={['bottom']}>
      <Stack.Screen options={{ title: t(isNew ? `plan.addTitles.${kind}` : `plan.editTitles.${kind}`) }} />
      <PlanItemEditor
        kind={kind}
        id={isNew ? undefined : id}
        templateId={template}
        goalType={preset}
        goalTargetMinor={targetMinor}
      />
    </Screen>
  );
}
