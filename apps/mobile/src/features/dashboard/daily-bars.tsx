import { StyleSheet, View } from 'react-native';

import { useSpendingAnalytics } from '@/features/analytics/api';
import { currentMonth, shiftMonthKey } from '@/features/analytics/month';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

import { AppText } from '@/components/app-text';

const DAYS = 14;
const HEIGHT = 56;

type Day = { date: string; totalMinor: number };

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The last `count` days up to today, oldest first, with 0 for days with no spending. */
export function lastDays(daily: Day[], today = new Date(), count = DAYS): Day[] {
  const byDate = new Map(daily.map((d) => [d.date, d.totalMinor]));
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i));
    const date = localDate(d);
    return { date, totalMinor: Math.max(0, byDate.get(date) ?? 0) };
  });
}

/**
 * Spending per day for the last two weeks, as small black bars. Days over today's daily amount are red,
 * so a glance shows how often you go over. The words under it say the same, so color is never alone.
 */
export function DailyBars({ dailyMinor, currency }: { dailyMinor: number; currency: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const month = currentMonth();
  // Early in the month, the last two weeks start in the month before.
  const needLast = new Date().getDate() < DAYS;
  const thisMonth = useSpendingAnalytics(month);
  const lastMonth = useSpendingAnalytics(needLast ? shiftMonthKey(month, -1) : month);

  if (!thisMonth.data) return null;
  const days = lastDays([...(needLast ? (lastMonth.data?.daily ?? []) : []), ...thisMonth.data.daily]);
  const max = Math.max(1, ...days.map((d) => d.totalMinor));
  const over = dailyMinor > 0 ? days.filter((d) => d.totalMinor > dailyMinor).length : 0;
  const total = days.reduce((sum, d) => sum + d.totalMinor, 0);

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <AppText variant="label">{t('home.lastTwoWeeks')}</AppText>
        <AppText variant="caption" color="textMuted">
          {t('home.dailyAverage', { amount: money(Math.round(total / DAYS), currency) })}
        </AppText>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${t('home.lastTwoWeeks')}. ${t('home.daysOver', { count: over, amount: money(dailyMinor, currency) })}`}
        style={styles.bars}>
        {days.map((d) => (
          <View
            key={d.date}
            style={[
              styles.bar,
              {
                height: d.totalMinor > 0 ? Math.max(3, (d.totalMinor / max) * HEIGHT) : 2,
                backgroundColor:
                  d.totalMinor === 0 ? colors.border : dailyMinor > 0 && d.totalMinor > dailyMinor ? colors.primary : colors.text,
              },
            ]}
          />
        ))}
      </View>
      {dailyMinor > 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('home.daysOver', { count: over, amount: money(dailyMinor, currency) })}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing(2) },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing(2) },
  bars: { height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bar: { flex: 1, borderTopLeftRadius: radius.bar, borderTopRightRadius: radius.bar },
});
