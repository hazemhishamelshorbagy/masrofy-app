import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { DebtCard } from '@/features/debts/debt-card';
import { usePlan } from '@/features/plan/api';
import { useSavings } from '@/features/savings/api';
import { FundCard, GoalCard } from '@/features/savings/pot-cards';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

const addPlanItem = (kind: 'goals' | 'sinkingFunds' | 'debts') =>
  router.push({ pathname: '/plan/[kind]/[id]', params: { kind, id: 'new' } });

/** Goals, big yearly costs (sinking funds) and debts: everything you save for or pay off. */
export default function GoalsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const savingsQuery = useSavings();
  const planQuery = usePlan();
  const savings = savingsQuery.data;
  const plan = planQuery.data;

  if (!savings || !plan) {
    return (
      <Screen edges={['top']}>
        <AppText variant="title" accessibilityRole="header">
          {t('goals.title')}
        </AppText>
        <QueryStatus queries={[savingsQuery, planQuery]} />
      </Screen>
    );
  }
  const c = savings.baseCurrency;
  const debts = plan.debts;
  const owed = debts.reduce((s, d) => s + d.remainingMinor, 0);

  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('goals.title')}
      </AppText>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <AppText variant="label" color="textMuted">
          {t('savings.totalSaved')}
        </AppText>
        <AppText variant="hero">{money(savings.totalSavedMinor, c)}</AppText>
        <AppText variant="caption" color="textMuted">
          {t('savings.everyMonth', { amount: money(savings.monthlyMinor, c) })}
        </AppText>
      </View>

      <ListRow
        icon="trending-up"
        title={t('inflation.title')}
        subtitle={
          savings.inflationRateBps === null
            ? t('inflation.notSet')
            : t('inflation.using', { rate: savings.inflationRateBps / 100 })
        }
        onPress={() => router.push('/inflation')}
      />

      <View style={styles.section}>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('savings.goals')}
        </AppText>
        {savings.goals.length === 0 ? (
          <AppText variant="caption" color="textMuted">
            {t('goals.empty')}
          </AppText>
        ) : (
          savings.goals.map((g) => <GoalCard key={g.goal.id} item={g} currency={c} />)
        )}
        <Button variant="secondary" label={t('plan.addTitles.goals')} onPress={() => addPlanItem('goals')} />
      </View>

      <View style={styles.section}>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('plan.sections.sinkingFunds')}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {t('savings.fundsHint')}
        </AppText>
        {savings.funds.map((f) => (
          <FundCard key={f.fund.id} item={f} currency={c} />
        ))}
        <Button variant="secondary" label={t('plan.addTitles.sinkingFunds')} onPress={() => addPlanItem('sinkingFunds')} />
      </View>

      <View style={styles.section}>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('debts.title')}
        </AppText>
        {debts.length ? (
          <AppText variant="caption" color="textMuted">
            {t('debts.totalLeft', { amount: money(owed, c) })}
          </AppText>
        ) : (
          <AppText variant="caption" color="textMuted">
            {t('debts.empty')}
          </AppText>
        )}
        {debts.map((d) => (
          <DebtCard key={d.id} debt={d} currency={c} />
        ))}
        {debts.filter((d) => d.remainingMinor > 0).length > 1 ? (
          <Button variant="secondary" label={t('debts.planTitle')} onPress={() => router.push('/debts/plan')} />
        ) : null}
        <Button variant="ghost" label={t('plan.addTitles.debts')} onPress={() => addPlanItem('debts')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, padding: spacing(5), gap: spacing(1) },
  section: { gap: spacing(2) },
});
