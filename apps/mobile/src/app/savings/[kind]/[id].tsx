import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { GradientCard } from '@/components/gradient-card';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { ProgressBar } from '@/components/progress-bar';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { monthLabel } from '@/features/analytics/month';
import { type PotKind, useContribute, usePotEntries, useRemoveContribution, useSavings } from '@/features/savings/api';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';
import { money, nowIso, shortDate } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

/** One goal or sinking fund: progress, what to do next, the inflation view and the history. */
export default function PotScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { kind: rawKind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const kind: PotKind = rawKind === 'fund' ? 'fund' : 'goal';
  const savingsQuery = useSavings();
  const savings = savingsQuery.data;
  const { data: entries = [] } = usePotEntries(kind, id);
  const contribute = useContribute(kind, id);
  const remove = useRemoveContribution();

  if (!savings) return <QueryStatus queries={[savingsQuery]} />;
  const goal = kind === 'goal' ? savings.goals.find((g) => g.goal.id === id) : undefined;
  const fund = kind === 'fund' ? savings.funds.find((f) => f.fund.id === id) : undefined;
  if (!goal && !fund) return <EmptyState icon="alert-circle" title={t('goals.title')} message={t('common.somethingWrong')} />;

  const c = savings.baseCurrency;
  const name = goal?.goal.name ?? fund?.fund.name ?? '';
  const saved = goal ? goal.progress.savedMinor : (fund?.status.savedMinor ?? 0);
  const target = goal ? goal.goal.targetMinor : (fund?.fund.amountMinor ?? 0);
  const percent = goal ? goal.progress.percent : (fund?.status.percent ?? 0);
  // The one-tap amount: the goal's monthly auto-save, or what the fund needs this month.
  const quick = goal ? (goal.goal.autoSaveMinor ?? 0) : (fund?.status.reserveMinor ?? 0);
  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];
  // Already put money aside this month? Then don't offer the one-tap button again (no double counting).
  const thisMonth = nowIso().slice(0, 7);
  const doneThisMonth = entries.some((e) => e.kind === 'contribution' && e.amountMinor > 0 && nowIso(new Date(e.occurredAt)).slice(0, 7) === thisMonth);

  const lines: string[] = [];
  if (goal) {
    const p = goal.progress;
    if (p.reached) lines.push(t('savings.reached'));
    else {
      lines.push(t('savings.left', { amount: money(p.remainingMinor, c) }));
      if (p.monthlyNeededMinor !== null && goal.goal.targetDate) {
        lines.push(
          p.monthsLeft === 0
            ? t('savings.dateMissed')
            : t('savings.toMakeIt', { amount: money(p.monthlyNeededMinor, c), date: shortDate(`${goal.goal.targetDate}T12:00:00`) }),
        );
      }
      if (goal.goal.autoSaveMinor) lines.push(t('savings.autoSave', { amount: money(goal.goal.autoSaveMinor, c) }));
      if (p.projectedMonth) lines.push(t('savings.projected', { month: monthLabel(p.projectedMonth) }));
    }
  } else if (fund) {
    const s = fund.status;
    lines.push(t('savings.due', { date: shortDate(`${s.dueDate}T12:00:00`) }));
    if (!s.passed && s.remainingMinor > 0) lines.push(t('savings.fundMonthly', { amount: money(s.reserveMinor, c), count: s.monthsLeft }));
    lines.push(t('savings.fundReserved'));
  }

  const move = (dir: 'in' | 'out') => router.push({ pathname: '/savings/move', params: { kind, id, dir } });
  const editPath = { pathname: '/plan/[kind]/[id]' as const, params: { kind: kind === 'goal' ? 'goals' : 'sinkingFunds', id } };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: name }} />
      <GradientCard>
        <AppText variant="label" color="textMuted">
          {t('savings.saved')}
        </AppText>
        <AppText variant="hero">{money(saved, c)}</AppText>
        <ProgressBar percent={percent} color={percent >= 100 ? 'success' : 'primary'} />
        <AppText variant="caption" color="textMuted">
          {t('savings.ofTarget', { percent, target: money(target, c) })}
        </AppText>
        {lines.map((line) => (
          <AppText key={line} variant="body">
            {line}
          </AppText>
        ))}
      </GradientCard>

      {quick > 0 && doneThisMonth ? (
        <View style={styles.done}>
          <Ionicons name="checkmark-circle" size={18} color={colors.success} />
          <AppText variant="label">{t('savings.doneThisMonth')}</AppText>
        </View>
      ) : quick > 0 ? (
        <Button
          label={t(goal ? 'savings.savedThisMonth' : 'savings.putAside', { amount: money(quick, c) })}
          loading={contribute.isPending}
          onPress={() => contribute.mutate({ amountMinor: quick, note: t('savings.monthlyNote') })}
        />
      ) : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button variant="secondary" label={t('savings.addMoney')} onPress={() => move('in')} />
        </View>
        <View style={styles.flex}>
          <Button variant="secondary" label={t('savings.takeOut')} disabled={saved <= 0} onPress={() => move('out')} />
        </View>
      </View>
      <AppText variant="caption" color="textMuted">
        {t('savings.labelOnly')}
      </AppText>

      {goal?.inflation ? (
        <View style={card}>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('inflation.title')}
          </AppText>
          {goal.inflation.targetThenMinor !== null && goal.goal.targetDate ? (
            <AppText>
              {t('inflation.targetThen', {
                rate: (savings.inflationRateBps ?? 0) / 100,
                target: money(goal.goal.targetMinor, c),
                then: money(goal.inflation.targetThenMinor, c),
                date: shortDate(`${goal.goal.targetDate}T12:00:00`),
              })}
            </AppText>
          ) : null}
          {goal.inflation.lostMinor > 0 ? (
            <AppText>
              {t('inflation.lost', {
                saved: money(saved, c),
                worth: money(goal.inflation.savedTodayValueMinor, c),
                lost: money(goal.inflation.lostMinor, c),
              })}
            </AppText>
          ) : null}
          <AppText variant="caption" color="textMuted">
            {t('inflation.estimate')}
          </AppText>
        </View>
      ) : goal && savings.inflationRateBps === null ? (
        <ListRow icon="trending-up" title={t('inflation.title')} subtitle={t('inflation.notSet')} onPress={() => router.push('/inflation')} />
      ) : null}

      <AppText variant="subtitle" accessibilityRole="header">
        {t('savings.history')}
      </AppText>
      {entries.length === 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('savings.noHistory')}
        </AppText>
      ) : (
        entries.map((e) => (
          <ListRow
            key={e.id}
            icon={e.kind === 'contribution' ? (e.amountMinor > 0 ? 'add-circle' : 'remove-circle') : 'cart'}
            iconColor={e.amountMinor > 0 ? 'success' : 'textMuted'}
            title={e.kind === 'contribution' ? (e.amountMinor > 0 ? t('savings.putAsideTitle') : t('savings.tookOut')) : (e.note ?? t(`transactions.types.${e.kind}`))}
            subtitle={[e.kind === 'contribution' ? e.note : t(`savings.entry.${e.kind}`), shortDate(e.occurredAt)].filter(Boolean).join(' · ')}
            value={`${e.amountMinor > 0 ? '+' : '−'}${money(Math.abs(e.amountMinor), c)}`}
            valueColor={e.amountMinor > 0 ? 'success' : 'text'}
            onPress={
              e.kind === 'contribution'
                ? async () => {
                    if (await confirmAsync(t('savings.deleteEntry'), t('common.delete'), t('common.cancel'))) remove.mutate(e.id);
                  }
                : () => router.push({ pathname: '/transactions/[id]', params: { id: e.id } })
            }
          />
        ))
      )}
      <Button variant="ghost" label={t('common.edit')} onPress={() => router.push(editPath)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(5), gap: spacing(2) },
  row: { flexDirection: 'row', gap: spacing(3) },
  done: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing(2), paddingVertical: spacing(2) },
  flex: { flex: 1 },
});
