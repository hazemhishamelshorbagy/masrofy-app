
import { AppText } from '@/components/app-text';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { PLAN_KINDS, usePlan } from '@/features/plan/api';
import { FloorSetting } from '@/features/plan/floor-setting';
import { PlanSection } from '@/features/plan/plan-section';
import { useTranslation } from '@/i18n';

export default function PlanScreen() {
  const { t } = useTranslation();
  const planQuery = usePlan();
  const plan = planQuery.data;

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText color="textMuted">{t('plan.hint')}</AppText>
      {plan ? PLAN_KINDS.map((kind) => <PlanSection key={kind} kind={kind} plan={plan} />) : <QueryStatus queries={[planQuery]} />}
      <FloorSetting />
    </Screen>
  );
}
