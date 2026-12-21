import { FREQUENCY_MONTHS, type Plan } from '@masrofy/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { PlanSection } from '@/features/plan/plan-section';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { spacing } from '@/theme';

/** 3 months of bills and installments, rounded up to the next 1,000. */
export function suggestedEmergencyFund(plan: Plan): number {
  const monthly =
    plan.bills.filter((b) => b.isActive).reduce((sum, b) => sum + b.amountMinor / FREQUENCY_MONTHS[b.frequency], 0) +
    plan.debts.filter((d) => d.remainingMinor > 0).reduce((sum, d) => sum + d.instalmentMinor, 0);
  const step = 100_000; // 1,000 EGP in piasters
  return Math.ceil((monthly * 3) / step) * step;
}

export function GoalsStep({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const hasEmergency = plan.goals.some((g) => g.type === 'emergency');
  const suggestion = suggestedEmergencyFund(plan);

  return (
    <View style={styles.box}>
      {!hasEmergency && suggestion > 0 ? (
        <>
          <AppText>{t('onboarding.emergencySuggestion', { amount: money(suggestion, 'EGP') })}</AppText>
          <Button
            variant="secondary"
            label={t('onboarding.addEmergency')}
            onPress={() =>
              router.push({
                pathname: '/plan/[kind]/[id]',
                params: { kind: 'goals', id: 'new', goalType: 'emergency', target: String(suggestion) },
              })
            }
          />
        </>
      ) : null}
      <PlanSection kind="goals" plan={plan} showTitle={false} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: spacing(3) } });
