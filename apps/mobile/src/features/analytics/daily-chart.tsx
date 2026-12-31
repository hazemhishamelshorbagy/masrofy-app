import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { spacing, useTheme } from '@/theme';

import { dayLabel } from './month';

type Props = {
  daily: { date: string; totalMinor: number }[];
  currency: string;
  /** Days after this one are in the future: no bar, and not in the average. */
  lastDay: string;
};

const HEIGHT = 120;
const GAP = 2;

/**
 * Spending per day as thin black columns (the clean-ledger look). A dashed line marks the daily average.
 * Tap a column to see that day's amount.
 */
export function DailyChart({ daily, currency, lastDay }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const days = daily.filter((d) => d.date <= lastDay);
  const values = daily.map((d) => (d.date <= lastDay ? Math.max(0, d.totalMinor) : 0));
  const max = Math.max(1, ...values);
  const average = days.length ? Math.round(days.reduce((s, d) => s + d.totalMinor, 0) / days.length) : 0;
  const columnWidth = width > 0 ? Math.min(24, (width - GAP * (daily.length - 1)) / daily.length) : 0;
  const avgTop = HEIGHT - (Math.max(0, average) / max) * HEIGHT;
  const picked = daily.find((d) => d.date === selected);

  return (
    <View style={styles.container}>
      <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
        {picked
          ? t('analytics.dayValue', { day: dayLabel(picked.date), value: money(picked.totalMinor, currency) })
          : t('analytics.dailyAverage', { value: money(average, currency) })}
      </AppText>
      <View
        style={[styles.plot, { borderBottomColor: colors.border }]}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {average > 0 ? (
          <View pointerEvents="none" style={[styles.average, { top: avgTop }]}>
            {Array.from({ length: Math.ceil(width / 8) }, (_, i) => (
              <View key={i} style={[styles.dash, { backgroundColor: colors.textMuted }]} />
            ))}
          </View>
        ) : null}
        <View style={[styles.columns, { gap: GAP }]}>
          {daily.map((d, i) => {
            const v = values[i] ?? 0;
            const isSelected = d.date === selected;
            return (
              <Pressable
                key={d.date}
                accessibilityRole="button"
                accessibilityLabel={t('analytics.dayValue', { day: dayLabel(d.date), value: money(d.totalMinor, currency) })}
                disabled={d.date > lastDay}
                onPress={() => setSelected(isSelected ? null : d.date)}
                hitSlop={{ top: 8, bottom: 8 }}
                style={[styles.hit, { width: columnWidth }]}>
                <View
                  style={[
                    styles.column,
                    {
                      height: v > 0 ? Math.max(2, (v / max) * HEIGHT) : 0,
                      backgroundColor: colors.text,
                      opacity: selected && !isSelected ? 0.35 : 1,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.axis}>
        <AppText variant="caption" color="textMuted">
          {dayLabel(daily[0]?.date ?? lastDay)}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {dayLabel(daily.at(-1)?.date ?? lastDay)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing(2) },
  plot: { height: HEIGHT, borderBottomWidth: 1, justifyContent: 'flex-end' },
  columns: { flexDirection: 'row', alignItems: 'flex-end', height: HEIGHT },
  hit: { height: HEIGHT, justifyContent: 'flex-end' },
  // Rounded at the top (data end), square at the baseline.
  column: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  average: { position: 'absolute', left: 0, right: 0, height: 1.5, flexDirection: 'row', gap: 4, overflow: 'hidden', zIndex: 1 },
  dash: { width: 4, height: 1.5 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
