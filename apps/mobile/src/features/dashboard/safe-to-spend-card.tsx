import type { Dashboard } from '@masrofy/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Ring } from '@/components/ring';
import { useTranslation } from '@/i18n';
import { money, shortDate, wholeAmount } from '@/lib/format';
import { spacing } from '@/theme';

import { DailyBars } from './daily-bars';

type Props = { dashboard: Dashboard | undefined };

/** Share of this cycle's money already spent (0–100), or null when there is no plan money yet. */
export function cycleSpentPercent(s: Dashboard['safeToSpend']): number | null {
  if (s.allowanceMinor <= 0) return null;
  const spent = s.spentBeforeTodayMinor + s.spentTodayMinor;
  return Math.min(100, Math.max(0, Math.round((spent * 100) / s.allowanceMinor)));
}

/**
 * The top of Home: the one red number (what is still safe to spend today), a ring for how much of
 * this cycle's money is gone, and small bars for the last two weeks.
 */
export function SafeToSpendCard({ dashboard }: Props) {
  const { t } = useTranslation();
  const s = dashboard?.safeToSpend;
  const currency = dashboard?.baseCurrency ?? 'EGP';
  const big = s ? money(s.leftTodayMinor, currency) : '—';
  const percent = s ? cycleSpentPercent(s) : null;

  return (
    <View style={styles.section}>
      <View style={styles.top}>
        <View accessible accessibilityLabel={`${t('home.safeToSpend')}: ${big}`} style={styles.numbers}>
          <AppText variant="label" color="textMuted">
            {t('home.safeToSpend')}
          </AppText>
          {s ? (
            // The whole amount, big; the currency small next to it. Rounded down, so it never says more than you have.
            <AppText numberOfLines={1} adjustsFontSizeToFit>
              <AppText variant="display" color="primary">
                {wholeAmount(s.leftTodayMinor, currency)}
              </AppText>
              <AppText variant="subtitle">{` ${currency}`}</AppText>
            </AppText>
          ) : (
            <AppText variant="display" color="primary">
              —
            </AppText>
          )}
          {s ? (
            <AppText variant="caption" color="textMuted">
              {t('home.perDay', { amount: money(s.dailyMinor, currency), count: s.daysLeft })}
            </AppText>
          ) : null}
        </View>
        {percent !== null ? <Ring percent={percent} label={t('home.cycleSpent', { percent })} /> : null}
      </View>
      {s ? (
        <AppText variant="caption" color="textMuted">
          {s.mode === 'salary' || s.mode === 'firstCycle'
            ? t('home.untilPayDay', { date: shortDate(`${s.cycleEnd}T12:00:00Z`) })
            : t('home.untilMonthEnd')}
          {s.spentTodayMinor > 0 ? ` · ${t('home.spentToday', { amount: money(s.spentTodayMinor, currency) })}` : ''}
        </AppText>
      ) : null}
      {s && dashboard ? <DailyBars dailyMinor={s.dailyMinor} currency={currency} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing(3) },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing(4) },
  numbers: { flex: 1, gap: spacing(1) },
});
