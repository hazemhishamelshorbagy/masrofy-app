import { type Debt, payoffTime } from '@masrofy/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

import { monthAfter } from './payoff-text';

/** One debt: what is left, the monthly payment, and when it ends at that pace. */
export function DebtCard({ debt, currency }: { debt: Debt; currency: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const done = debt.remainingMinor === 0;
  const time = done
    ? null
    : payoffTime({ balanceMinor: debt.remainingMinor, paymentMinor: debt.instalmentMinor, interestRateBps: debt.interestRateBps });
  const ends = done ? t('debts.paidOff') : time ? t('debts.endsIn', { month: monthAfter(time.months) }) : t('debts.never');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${debt.name}, ${t('debts.left', { amount: money(debt.remainingMinor, currency) })}, ${ends}`}
      onPress={() => router.push({ pathname: '/debts/[id]', params: { id: debt.id } })}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}>
      <View style={styles.header}>
        <AppText variant="subtitle" style={styles.flex} numberOfLines={1}>
          {debt.name}
        </AppText>
        <AppText variant="subtitle">{money(debt.remainingMinor, currency)}</AppText>
      </View>
      <AppText variant="caption" color="textMuted">
        {[t('debts.monthly', { amount: money(debt.instalmentMinor, currency) }), debt.interestRateBps ? t('debts.interest', { rate: debt.interestRateBps / 100 }) : null]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
      <AppText variant="caption" color={time === null && !done ? 'danger' : 'text'}>
        {ends}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(1) },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
});
