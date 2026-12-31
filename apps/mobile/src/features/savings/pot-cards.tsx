import { Ionicons } from '@expo/vector-icons';
import type { FundWithStatus, GoalWithProgress } from '@masrofy/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ProgressBar } from '@/components/progress-bar';
import { monthLabel } from '@/features/analytics/month';
import { useTranslation } from '@/i18n';
import { money, shortDate } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

function Card({ children, onPress, label }: { children: React.ReactNode; onPress: () => void; label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      {children}
    </Pressable>
  );
}

/** A goal: saved of target, a bar, and whether the monthly saving gets there on time. */
export function GoalCard({ item, currency }: { item: GoalWithProgress; currency: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { goal, progress: p } = item;
  const savedOf = t('savings.savedOf', { saved: money(p.savedMinor, currency), target: money(goal.targetMinor, currency) });

  let status: { icon: React.ComponentProps<typeof Ionicons>['name']; color: string; text: string } | null = null;
  if (p.reached) status = { icon: 'checkmark-circle', color: colors.success, text: t('savings.reached') };
  else if (p.onTrack === true && p.monthlyNeededMinor !== null)
    status = { icon: 'checkmark-circle', color: colors.success, text: t('savings.onTrack', { amount: money(p.monthlyNeededMinor, currency) }) };
  else if (p.onTrack === false && p.monthlyNeededMinor !== null)
    status = { icon: 'alert-circle', color: colors.warning, text: t('savings.needMonthly', { amount: money(p.monthlyNeededMinor, currency) }) };
  else if (p.projectedMonth)
    status = { icon: 'time-outline', color: colors.textMuted, text: t('savings.projected', { month: monthLabel(p.projectedMonth) }) };

  return (
    <Card label={`${goal.name}, ${savedOf}`} onPress={() => router.push({ pathname: '/savings/[kind]/[id]', params: { kind: 'goal', id: goal.id } })}>
      <View style={styles.header}>
        <AppText variant="subtitle" style={styles.flex} numberOfLines={1}>
          {goal.name}
        </AppText>
        <AppText variant="label" color="textMuted">{`${p.percent}%`}</AppText>
      </View>
      <ProgressBar percent={p.percent} color={p.reached ? 'success' : 'primary'} />
      <AppText variant="caption" color="textMuted">
        {savedOf}
      </AppText>
      {status ? (
        <View style={styles.status}>
          <Ionicons name={status.icon} size={14} color={status.color} />
          <AppText variant="caption" style={styles.flex}>
            {status.text}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

/** A sinking fund: what to put aside this month for a cost on a known date. */
export function FundCard({ item, currency }: { item: FundWithStatus; currency: string }) {
  const { t } = useTranslation();
  const { fund, status: s } = item;
  const savedOf = t('savings.savedOf', { saved: money(s.savedMinor, currency), target: money(fund.amountMinor, currency) });
  return (
    <Card label={`${fund.name}, ${savedOf}`} onPress={() => router.push({ pathname: '/savings/[kind]/[id]', params: { kind: 'fund', id: fund.id } })}>
      <View style={styles.header}>
        <AppText variant="subtitle" style={styles.flex} numberOfLines={1}>
          {fund.name}
        </AppText>
        <AppText variant="label" color="textMuted">
          {shortDate(`${s.dueDate}T12:00:00`)}
        </AppText>
      </View>
      <ProgressBar percent={s.percent} color={s.remainingMinor === 0 ? 'success' : 'primary'} />
      <AppText variant="caption" color="textMuted">
        {savedOf}
      </AppText>
      <AppText variant="caption">
        {!fund.isActive
          ? t('savings.fundPaused')
          : s.passed
            ? t('savings.fundPassed')
            : s.remainingMinor === 0
              ? t('savings.fundReady')
              : t('savings.fundMonthly', { amount: money(s.reserveMinor, currency), count: s.monthsLeft })}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(2) },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing(1) },
});
