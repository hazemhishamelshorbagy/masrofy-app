import { Ionicons } from '@expo/vector-icons';
import type { BudgetLine, BudgetStatus } from '@masrofy/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { type ColorTokens, radius, spacing, useTheme } from '@/theme';

const LOOK: Record<BudgetStatus, { color: keyof ColorTokens; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  ok: { color: 'success', icon: 'checkmark-circle' },
  warning: { color: 'warning', icon: 'alert-circle' },
  over: { color: 'danger', icon: 'close-circle' },
};

/** One budget line: "Food — EGP 850 of 1,000", a progress bar, and its status with an icon and words. */
export function BudgetProgress({ label, line, currency }: { label: string; line: BudgetLine; currency: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const look = LOOK[line.status];
  const status =
    line.status === 'over'
      ? t('budgets.status.over', { amount: money(line.spentMinor - line.limitMinor, currency) })
      : line.status === 'warning'
        ? t('budgets.status.warning', { percent: line.percent })
        : t('budgets.status.ok', { amount: money(line.limitMinor - line.spentMinor, currency) });

  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}, ${t('budgets.spentOf', { spent: money(line.spentMinor, currency), limit: money(line.limitMinor, currency) })}, ${status}`}>
      <View style={styles.header}>
        <AppText variant="label" style={styles.flex} numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {t('budgets.spentOf', { spent: money(line.spentMinor, currency), limit: money(line.limitMinor, currency) })}
        </AppText>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.fill, { width: `${Math.min(100, Math.max(1, line.percent))}%`, backgroundColor: colors[look.color] }]} />
      </View>
      <View style={styles.status}>
        <Ionicons name={look.icon} size={14} color={colors[look.color]} />
        <AppText variant="caption" color="textMuted">
          {status}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing(1.5) },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: spacing(2) },
  flex: { flex: 1 },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing(1) },
});
