import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useSpendingAnalytics } from '@/features/analytics/api';
import { currentMonth, topCategories } from '@/features/analytics/month';
import { useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Share of the total, in whole percent. */
export function sharePercent(part: number, total: number): number {
  return total > 0 ? Math.round((part * 100) / total) : 0;
}

/** "Where it went this month": the 4 biggest categories as soft tiles (icon, share, amount, name). */
export function CategoryTiles({ currency }: { currency: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useSpendingAnalytics(currentMonth());
  const { data: categories = [] } = useCategories();
  if (!data || data.totalMinor <= 0) return null;

  const top = topCategories(data.byCategory, 4);
  return (
    <View style={styles.section}>
      <AppText variant="subtitle" accessibilityRole="header">
        {t('home.whereItWent')}
      </AppText>
      <View style={styles.grid}>
        {top.map((row) => {
          const category = categories.find((c) => c.id === row.categoryId);
          const name = category?.name ?? t('analytics.otherCategories');
          const tint = category?.color ?? colors.primary;
          const pct = sharePercent(row.totalMinor, data.totalMinor);
          return (
            <Pressable
              key={row.categoryId ?? 'other'}
              accessibilityRole="button"
              accessibilityLabel={`${name}: ${pct}%, ${money(row.totalMinor, currency)}`}
              onPress={() => router.push('/spending')}
              style={({ pressed }) => [styles.tile, softShadow, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}>
              {/* The category's own color at 12% behind its icon. */}
              <View style={[styles.chip, { backgroundColor: `${tint}1F` }]}>
                <Ionicons name={(category?.icon ?? 'ellipsis-horizontal') as IconName} size={20} color={tint} />
              </View>
              <View style={styles.row}>
                <AppText variant="amount">{`${pct}%`}</AppText>
                <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
                  {money(row.totalMinor, currency)}
                </AppText>
              </View>
              <AppText variant="caption" color="textMuted" numberOfLines={1}>
                {name}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing(3) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(3) },
  tile: { flexBasis: '47%', flexGrow: 1, borderRadius: radius.card - 4, padding: spacing(3.5), gap: spacing(1.5) },
  chip: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing(2) },
  shrink: { flexShrink: 1 },
});
