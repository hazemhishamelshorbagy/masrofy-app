import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import type { Category } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { spacing, useTheme } from '@/theme';

import { topCategories } from './month';

type Props = {
  rows: { categoryId: string; totalMinor: number }[];
  totalMinor: number;
  currency: string;
  categories: Map<string, Category>;
};

const BAR = 12;

/**
 * Where the money went: one horizontal bar per category, biggest first.
 * One series → one color (brand) for every bar; the value sits at the end of the row in text color.
 */
export function CategoryBars({ rows, totalMinor, currency, categories }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const list = topCategories(rows);
  const max = Math.max(1, ...list.map((r) => r.totalMinor));

  return (
    <View style={styles.list} accessibilityRole="list">
      {list.map((row) => {
        const name = row.categoryId ? (categories.get(row.categoryId)?.name ?? row.categoryId) : t('analytics.otherCategories');
        const share = totalMinor > 0 ? Math.round((row.totalMinor * 100) / totalMinor) : 0;
        const value = money(row.totalMinor, currency);
        return (
          <View
            key={row.categoryId ?? 'other'}
            style={styles.row}
            accessible
            accessibilityLabel={t('analytics.categoryA11y', { name, value, share })}>
            <View style={styles.labels}>
              <AppText variant="label" numberOfLines={1} style={styles.name}>
                {name}
              </AppText>
              <AppText variant="label">{value}</AppText>
              <AppText variant="caption" color="textMuted" style={styles.share}>
                {`${share}%`}
              </AppText>
            </View>
            <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
              <View
                style={[
                  styles.bar,
                  { backgroundColor: colors.primary, width: `${Math.max(2, (row.totalMinor * 100) / max)}%` },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing(3) },
  row: { gap: spacing(1) },
  labels: { flexDirection: 'row', alignItems: 'baseline', gap: spacing(2) },
  name: { flex: 1 },
  share: { minWidth: 36, textAlign: 'right' },
  track: { height: BAR, borderRadius: 4, overflow: 'hidden' },
  // Square at the start (the baseline), rounded at the data end.
  bar: { height: BAR, borderTopEndRadius: 4, borderBottomEndRadius: 4 },
});
