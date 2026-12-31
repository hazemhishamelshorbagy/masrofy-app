import type { Dashboard } from '@masrofy/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

/** "How we got this": income − commitments − spending = remaining. Builds trust in the number. */
export function BreakdownCard({ dashboard }: { dashboard: Dashboard }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = dashboard.safeToSpend;
  const c = dashboard.baseCurrency;
  const start =
    s.mode === 'firstCycle'
      ? { label: t('home.startingMoney'), value: s.allowanceMinor + s.commitments.totalMinor }
      : s.mode === 'runway'
        ? { label: t('home.moneyNow'), value: s.allowanceMinor + s.commitments.totalMinor }
        : { label: t('home.income'), value: s.incomeMinor };

  type Line = { label: string; value: number; minus?: boolean };
  const out: Line[] = [
    { label: t('home.bills'), value: s.commitments.billsMinor, minus: true },
    { label: t('home.installments'), value: s.commitments.debtsMinor, minus: true },
    { label: t('home.gameya'), value: s.commitments.gameyasMinor, minus: true },
    { label: t('home.goalSavings'), value: s.commitments.goalsMinor, minus: true },
    { label: t('home.fundSavings'), value: s.commitments.fundsMinor, minus: true },
    { label: t('home.spentCycle'), value: s.spentBeforeTodayMinor + s.spentTodayMinor, minus: true },
  ];
  const lines: Line[] = [start, ...out.filter((line) => line.value !== 0)];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="subtitle" accessibilityRole="header">
        {t('home.breakdownTitle')}
      </AppText>
      {lines.map((line) => (
        <View key={line.label} style={styles.line}>
          {/* The label wraps if it must; the amount always stays on one line. */}
          <AppText color="textMuted" style={styles.label}>
            {line.label}
          </AppText>
          <AppText variant="amount" numberOfLines={1} style={styles.amount}>
            {`${line.minus ? '−' : ''}${money(line.value, c)}`}
          </AppText>
        </View>
      ))}
      <View style={[styles.line, styles.total, { borderTopColor: colors.border }]}>
        <AppText variant="subtitle" style={styles.label}>
          {t('home.remaining')}
        </AppText>
        <AppText variant="subtitle" numberOfLines={1} style={styles.amount} color={s.remainingMinor < 0 ? 'danger' : 'text'}>
          {money(s.remainingMinor, c)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(5), gap: spacing(2) },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing(3) },
  label: { flex: 1 },
  amount: { flexShrink: 0, textAlign: 'right' },
  total: { borderTopWidth: 1, paddingTop: spacing(2), marginTop: spacing(1) },
});
