import type { Dashboard } from '@masrofy/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Ring } from '@/components/ring';
import { useTranslation } from '@/i18n';
import { amountOnly, money, shortDate } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

type Props = { dashboard: Dashboard | undefined };

/** Share of this cycle's money already spent (0–100), or null when there is no plan money yet. */
export function cycleSpentPercent(s: Dashboard['safeToSpend']): number | null {
  if (s.allowanceMinor <= 0) return null;
  const spent = s.spentBeforeTodayMinor + s.spentTodayMinor;
  return Math.min(100, Math.max(0, Math.round((spent * 100) / s.allowanceMinor)));
}

/**
 * The top of Home: a soft white card with what is still safe to spend today,
 * and a small ring for how much of this cycle's money is gone.
 */
export function SafeToSpendCard({ dashboard }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = dashboard?.safeToSpend;
  const currency = dashboard?.baseCurrency ?? 'EGP';
  const big = s ? money(s.leftTodayMinor, currency) : '—';
  const percent = s ? cycleSpentPercent(s) : null;

  return (
    <View style={[styles.card, softShadow, { backgroundColor: colors.surface }]}>
      <View style={styles.top}>
        <View accessible accessibilityLabel={`${t('home.safeToSpend')}: ${big}`} style={styles.numbers}>
          <AppText variant="caption" color="textMuted">
            {t('home.safeToSpend')}
          </AppText>
          {s ? (
            // Two texts side by side (not one text inside another): on a phone, a small text holding a big one
            // keeps the small line height, so the big number spilled up over the label.
            <View style={styles.amountRow}>
              <AppText variant="label" color="textMuted">
                {currency}
              </AppText>
              <AppText variant="display" numberOfLines={1} adjustsFontSizeToFit style={styles.shrink}>
                {amountOnly(s.leftTodayMinor, currency)}
              </AppText>
            </View>
          ) : (
            <AppText variant="display">—</AppText>
          )}
          {s ? (
            <AppText variant="caption" color="textMuted">
              {t('home.perDay', { amount: money(s.dailyMinor, currency), count: s.daysLeft })}
            </AppText>
          ) : null}
        </View>
        {percent !== null ? <Ring percent={percent} size={64} color="primary" label={t('home.cycleSpent', { percent })} /> : null}
      </View>
      {s ? (
        <AppText variant="caption" color="textMuted">
          {s.mode === 'salary' || s.mode === 'firstCycle'
            ? t('home.untilPayDay', { date: shortDate(`${s.cycleEnd}T12:00:00Z`) })
            : t('home.untilMonthEnd')}
          {s.spentTodayMinor > 0 ? ` · ${t('home.spentToday', { amount: money(s.spentTodayMinor, currency) })}` : ''}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: spacing(5), gap: spacing(2) },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing(4) },
  numbers: { flex: 1, gap: spacing(0.5) },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing(1.5) },
  shrink: { flexShrink: 1 },
});
