import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { QueryStatus } from '@/components/query-status';
import { AppText } from '@/components/app-text';
import { GradientCard } from '@/components/gradient-card';
import { ListRow } from '@/components/list-row';
import { useBudget } from '@/features/budgets/api';
import { BudgetProgress } from '@/features/budgets/budget-progress';
import { type Category, useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, softShadow, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { useSpendingAnalytics } from './api';
import { CategoryBars } from './category-bars';
import { DailyChart } from './daily-chart';
import { currentMonth, monthLabel, percentChange, shiftMonthKey } from './month';

/** The "Overview" half of the Spending tab: one month at a time. */
export function SpendingOverview() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const thisMonth = currentMonth();
  const [month, setMonth] = useState(thisMonth);
  const analytics = useSpendingAnalytics(month);
  const { data } = analytics;
  const budget = useBudget();
  const categories = useCategories();
  const categoryMap = useMemo(
    () => new Map<string, Category>((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );
  const isCurrent = month === thisMonth;
  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];

  const lastDay = isCurrent
    ? `${month}-${String(new Date().getDate()).padStart(2, '0')}`
    : (data?.daily.at(-1)?.date ?? `${month}-31`);
  const compareTo = data ? (isCurrent ? data.previousSameDaysMinor : data.previousTotalMinor) : 0;
  const change = data ? percentChange(data.totalMinor, compareTo) : null;

  return (
    <View style={styles.container}>
      <View style={styles.switcher}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('analytics.previousMonth')}
          onPress={() => setMonth(shiftMonthKey(month, -1))}
          style={styles.arrow}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <AppText variant="subtitle" accessibilityRole="header">
          {monthLabel(month)}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('analytics.nextMonth')}
          accessibilityState={{ disabled: isCurrent }}
          disabled={isCurrent}
          onPress={() => setMonth(shiftMonthKey(month, 1))}
          style={[styles.arrow, { opacity: isCurrent ? 0.3 : 1 }]}>
          <Ionicons name="chevron-forward" size={22} color={colors.text} />
        </Pressable>
      </View>

      {!data ? (
        <QueryStatus queries={[analytics]} />
      ) : (
        <>
          <GradientCard>
            <AppText variant="label" color="textMuted">
              {t('analytics.spent')}
            </AppText>
            <AppText variant="hero">{money(data.totalMinor, data.baseCurrency)}</AppText>
            {change !== null ? (
              <View style={styles.inline}>
                <Ionicons name={change > 0 ? 'arrow-up' : change < 0 ? 'arrow-down' : 'remove'} size={14} color={colors.onPrimary} />
                <AppText variant="caption" color="textMuted">
                  {t(isCurrent ? 'analytics.vsSameDays' : 'analytics.vsLastMonth', {
                    percent: Math.abs(change),
                    direction: t(change > 0 ? 'analytics.more' : change < 0 ? 'analytics.less' : 'analytics.same'),
                    amount: money(compareTo, data.baseCurrency),
                  })}
                </AppText>
              </View>
            ) : null}
            {data.incomeMinor > 0 ? (
              <AppText variant="caption" color="textMuted">
                {t('analytics.income', { amount: money(data.incomeMinor, data.baseCurrency) })}
              </AppText>
            ) : null}
          </GradientCard>

          {data.byCategory.length === 0 ? (
            <AppText color="textMuted">{t('analytics.empty')}</AppText>
          ) : (
            <>
              <View style={card}>
                <AppText variant="subtitle" accessibilityRole="header">
                  {t('analytics.byCategory')}
                </AppText>
                <CategoryBars
                  rows={data.byCategory}
                  totalMinor={data.totalMinor}
                  currency={data.baseCurrency}
                  categories={categoryMap}
                />
              </View>
              <View style={card}>
                <AppText variant="subtitle" accessibilityRole="header">
                  {t('analytics.byDay')}
                </AppText>
                <DailyChart daily={data.daily} currency={data.baseCurrency} lastDay={lastDay} />
              </View>
            </>
          )}

          {isCurrent && budget.data && !budget.data.isEmpty ? (
            <View style={card}>
              <AppText variant="subtitle" accessibilityRole="header">
                {t('budgets.title')}
              </AppText>
              {budget.data.total ? (
                <BudgetProgress label={t('budgets.total')} line={budget.data.total} currency={data.baseCurrency} />
              ) : null}
              {budget.data.categories.slice(0, 3).map((line) => (
                <BudgetProgress
                  key={line.categoryId}
                  label={categoryMap.get(line.categoryId)?.name ?? line.categoryId}
                  line={line}
                  currency={data.baseCurrency}
                />
              ))}
            </View>
          ) : null}
        </>
      )}

      <ListRow icon="speedometer" title={t('budgets.title')} subtitle={t('budgets.rowHint')} onPress={() => router.push('/budgets')} />
      <ListRow
        icon="repeat"
        title={t('subscriptions.title')}
        subtitle={t('subscriptions.rowHint')}
        onPress={() => router.push('/subscriptions')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing(4) },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(5), gap: spacing(3) },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing(1) },
});
