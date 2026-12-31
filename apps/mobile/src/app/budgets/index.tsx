import { DEFAULT_CURRENCY } from '@masrofy/shared';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { GradientCard } from '@/components/gradient-card';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useBudget } from '@/features/budgets/api';
import { BudgetProgress } from '@/features/budgets/budget-progress';
import { type Category, useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';
import { useAuthStore } from '@/store/auth-store';

/** This month's budget: total and per-category limits with progress. */
export default function BudgetsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const budgetQuery = useBudget();
  const budget = budgetQuery.data;
  const categories = useCategories();
  const currency = useAuthStore((s) => s.user?.baseCurrency) ?? DEFAULT_CURRENCY;
  const categoryMap = useMemo(
    () => new Map<string, Category>((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );
  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];

  if (!budget) return <QueryStatus queries={[budgetQuery]} />;

  return (
    <Screen edges={['bottom']}>
      {budget.isEmpty ? (
        <EmptyState icon="speedometer-outline" title={t('budgets.emptyTitle')} message={t('budgets.empty')} />
      ) : (
        <>
          {budget.inherited ? <AppText color="textMuted">{t('budgets.inherited')}</AppText> : null}
          <GradientCard>
            <AppText variant="label">{t('budgets.spentThisMonth')}</AppText>
            <AppText variant="hero">{money(budget.totalSpentMinor, currency)}</AppText>
          </GradientCard>
          {budget.total ? (
            <View style={card}>
              <BudgetProgress label={t('budgets.total')} line={budget.total} currency={currency} />
            </View>
          ) : null}
          {budget.categories.length ? (
            <View style={card}>
              <AppText variant="subtitle" accessibilityRole="header">
                {t('budgets.byCategory')}
              </AppText>
              {budget.categories.map((line) => (
                <BudgetProgress
                  key={line.categoryId}
                  label={categoryMap.get(line.categoryId)?.name ?? line.categoryId}
                  line={line}
                  currency={currency}
                />
              ))}
            </View>
          ) : null}
          <AppText variant="caption" color="textMuted">
            {t('budgets.alertsInfo')}
          </AppText>
        </>
      )}
      <Button label={budget.isEmpty ? t('budgets.create') : t('budgets.edit')} onPress={() => router.push('/budgets/edit')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(5), gap: spacing(3) },
});
