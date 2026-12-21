import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { radius, spacing, useTheme } from '@/theme';

import { useBudget } from './api';

/** On Home: "Food is at 85% of its budget". Shows the most urgent line only; hidden when all is fine. */
export function BudgetNotice() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: budget } = useBudget();
  const { data: categories = [] } = useCategories();
  if (!budget || budget.isEmpty) return null;

  const lines = [
    ...(budget.total ? [{ name: t('budgets.total'), ...budget.total }] : []),
    ...budget.categories.map((c) => ({ name: categories.find((x) => x.id === c.categoryId)?.name ?? c.categoryId, ...c })),
  ].filter((l) => l.status !== 'ok');
  const worst = lines.sort((a, b) => b.percent - a.percent)[0];
  if (!worst) return null;

  const tone = worst.status === 'over' ? 'danger' : 'warning';
  const text =
    worst.status === 'over'
      ? t('budgets.noticeOver', { name: worst.name, percent: worst.percent })
      : t('budgets.noticeWarning', { name: worst.name, percent: worst.percent });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={() => router.push('/budgets')}
      style={[styles.notice, { borderColor: colors[tone], backgroundColor: colors.surface }]}>
      <View style={styles.row}>
        <Ionicons name={worst.status === 'over' ? 'close-circle' : 'alert-circle'} size={20} color={colors[tone]} />
        <AppText style={styles.flex}>{text}</AppText>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  notice: { borderRadius: radius.card, borderWidth: 1, borderStartWidth: 4, padding: spacing(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
});
