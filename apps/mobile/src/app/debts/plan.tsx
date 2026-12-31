import { parseAmount, payoffPlan, type PayoffStrategy } from '@masrofy/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChipSelect } from '@/components/chip-select';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { monthAfter } from '@/features/debts/payoff-text';
import { usePlan } from '@/features/plan/api';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

/** Snowball vs avalanche: in what order to pay debts off, with an extra amount each month. */
export default function PayoffPlanScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const planQuery = usePlan();
  const plan = planQuery.data;
  const [extra, setExtra] = useState('');
  const [strategy, setStrategy] = useState<PayoffStrategy>('avalanche');

  if (!plan) return <QueryStatus queries={[planQuery]} />;
  const debts = plan.debts
    .filter((d) => d.remainingMinor > 0)
    .map((d) => ({ id: d.id, balanceMinor: d.remainingMinor, paymentMinor: d.instalmentMinor, interestRateBps: d.interestRateBps }));
  const extraMinor = parseAmount(extra, 'EGP') ?? 0;
  const result = {
    avalanche: payoffPlan(debts, extraMinor, 'avalanche'),
    snowball: payoffPlan(debts, extraMinor, 'snowball'),
  };
  const chosen = result[strategy];
  const other = result[strategy === 'avalanche' ? 'snowball' : 'avalanche'];
  const name = (id: string) => plan.debts.find((d) => d.id === id)?.name ?? '';
  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText color="textMuted">{t('debts.planExplain')}</AppText>
      <TextField label={t('debts.extraLabel')} value={extra} onChangeText={setExtra} keyboardType="decimal-pad" placeholder="0" />
      <ChipSelect
        label={t('debts.strategy')}
        options={[
          { value: 'avalanche', label: t('debts.avalanche') },
          { value: 'snowball', label: t('debts.snowball') },
        ]}
        value={strategy}
        onChange={setStrategy}
      />
      <AppText variant="caption" color="textMuted">
        {t(strategy === 'avalanche' ? 'debts.avalancheHint' : 'debts.snowballHint')}
      </AppText>

      {chosen ? (
        <View style={card} accessibilityLiveRegion="polite">
          <AppText variant="subtitle">{t('debts.freeBy', { month: monthAfter(chosen.months) })}</AppText>
          <AppText color="textMuted">{t('debts.interestTotal', { amount: money(chosen.totalInterestMinor, 'EGP') })}</AppText>
          {other && other.totalInterestMinor !== chosen.totalInterestMinor ? (
            <AppText variant="caption" color="textMuted">
              {t('debts.compare', {
                other: t(strategy === 'avalanche' ? 'debts.snowball' : 'debts.avalanche'),
                month: monthAfter(other.months),
                interest: money(other.totalInterestMinor, 'EGP'),
              })}
            </AppText>
          ) : null}
        </View>
      ) : (
        <AppText color="danger">{t('debts.planNever')}</AppText>
      )}

      {chosen ? (
        <>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('debts.order')}
          </AppText>
          {chosen.order.map((o, i) => (
            <ListRow
              key={o.id}
              icon="flag"
              title={`${i + 1}. ${name(o.id)}`}
              subtitle={t('debts.doneIn', { month: monthAfter(o.month) })}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(5), gap: spacing(2) },
});
