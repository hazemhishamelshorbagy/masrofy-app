import { ActivityIndicator } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { PLAN_KINDS, usePlan } from '@/features/plan/api';
import { FloorSetting } from '@/features/plan/floor-setting';
import { PlanSection } from '@/features/plan/plan-section';
import { useTranslation } from '@/i18n';

export default function PlanScreen() {
  const { t } = useTranslation();
  const { data: plan } = usePlan();

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText color="textMuted">{t('plan.hint')}</AppText>
      {plan ? PLAN_KINDS.map((kind) => <PlanSection key={kind} kind={kind} plan={plan} />) : <ActivityIndicator />}
      <FloorSetting />
    </Screen>
  );
}
