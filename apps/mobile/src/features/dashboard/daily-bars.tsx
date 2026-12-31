import { StyleSheet, View } from 'react-native';

import { useSpendingAnalytics } from '@/features/analytics/api';
import { currentMonth, shiftMonthKey } from '@/features/analytics/month';
import { AppText } from '@/components/app-text';
import { LineChart } from '@/components/line-chart';
import { deviceLocale, useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { spacing } from '@/theme';

const DAYS = 14;
const WEEK = 7;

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

/** "2026-12-31" → "Thu" in the device language. */
function weekday(date: string): string {
  return new Intl.DateTimeFormat(deviceLocale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}

/**
 * Spending per day for the last 7 days as a smooth line over soft columns. The biggest day is picked
 * at first; tap a column to see another day. The words under it count the days over the daily amount.
 */
export function DailyBars({ dailyMinor, currency }: { dailyMinor: number; currency: string }) {
  const { t } = useTranslation();
  const month = currentMonth();
  // Early in the month, the last week starts in the month before.
  const needLast = new Date().getDate() < WEEK;
  const thisMonth = useSpendingAnalytics(month);
  const lastMonth = useSpendingAnalytics(needLast ? shiftMonthKey(month, -1) : month);

  if (!thisMonth.data) return null;
  const days = lastDays([...(needLast ? (lastMonth.data?.daily ?? []) : []), ...thisMonth.data.daily], new Date(), WEEK);
  const biggest = days.reduce((a, b) => (b.totalMinor > a.totalMinor ? b : a), days[0]!);
  const over = dailyMinor > 0 ? days.filter((d) => d.totalMinor > dailyMinor).length : 0;
  const overText = t('home.daysOverWeek', { count: over, amount: money(dailyMinor, currency) });
  const points = days.map((d) => ({ key: d.date, label: weekday(d.date), value: d.totalMinor, valueText: money(d.totalMinor, currency) }));

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('home.lastWeek')}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {t('home.dailyAverage', { amount: money(Math.round(days.reduce((s, d) => s + d.totalMinor, 0) / WEEK), currency) })}
        </AppText>
      </View>
      <LineChart points={points} initialKey={biggest.date} summary={`${t('home.lastWeek')}. ${dailyMinor > 0 ? overText : ''}`} />
      {dailyMinor > 0 ? (
        <AppText variant="caption" color="textMuted">
          {overText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing(3) },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing(2) },
});
