import type { Dashboard } from '@masrofy/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { money, shortDate } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

type Props = { dashboard: Dashboard | undefined };

/** The red hero card: what is still safe to spend today, and the daily amount behind it. */
export function SafeToSpendCard({ dashboard }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = dashboard?.safeToSpend;
  const currency = dashboard?.baseCurrency ?? 'EGP';
  const big = s ? money(s.leftTodayMinor, currency) : '—';

  return (
    <View
      accessible
      accessibilityLabel={`${t('home.safeToSpend')}: ${big}`}
      style={[styles.hero, { backgroundColor: colors.heroStart }]}>
      <AppText variant="label" color="onPrimary">
        {t('home.safeToSpend')}
      </AppText>
      <AppText variant="hero" color="onPrimary">
        {big}
      </AppText>
      {s ? (
        <>
          <AppText variant="body" color="onPrimary">
            {t('home.perDay', { amount: money(s.dailyMinor, currency), count: s.daysLeft })}
          </AppText>
          <AppText variant="caption" color="onPrimary">
            {s.mode === 'salary' || s.mode === 'firstCycle'
              ? t('home.untilPayDay', { date: shortDate(`${s.cycleEnd}T12:00:00Z`) })
              : t('home.untilMonthEnd')}
            {s.spentTodayMinor > 0 ? ` · ${t('home.spentToday', { amount: money(s.spentTodayMinor, currency) })}` : ''}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.card, padding: spacing(6), gap: spacing(2) },
});
