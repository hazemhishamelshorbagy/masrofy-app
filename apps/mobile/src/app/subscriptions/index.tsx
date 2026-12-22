import { DEFAULT_CURRENCY } from '@masrofy/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { usePlan } from '@/features/plan/api';
import { subscriptionSummary } from '@/features/subscriptions/subscriptions';
import { useTranslation } from '@/i18n';
import { localDayIso, money, shortDate } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';
import { useAuthStore } from '@/store/auth-store';

/** Everything you renew (Netflix, gym, internet…), what it costs a month and a year, and when it renews. */
export default function SubscriptionsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const planQuery = usePlan();
  const plan = planQuery.data;
  const currency = useAuthStore((s) => s.user?.baseCurrency) ?? DEFAULT_CURRENCY;
  if (!plan) return <QueryStatus queries={[planQuery]} />;

  const summary = subscriptionSummary(plan.bills, localDayIso(0).slice(0, 10));
  const add = () => router.push({ pathname: '/plan/[kind]/[id]', params: { kind: 'bills', id: 'new', template: 'streaming' } });

  return (
    <Screen edges={['bottom']}>
      {summary.rows.length === 0 ? (
        <EmptyState icon="repeat" title={t('subscriptions.title')} message={t('subscriptions.empty')} />
      ) : (
        <>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText variant="label" color="textMuted">
              {t('subscriptions.perMonth')}
            </AppText>
            <AppText variant="hero">{money(summary.monthlyMinor, currency)}</AppText>
            <AppText variant="caption" color="textMuted">
              {t('subscriptions.perYear', { amount: money(summary.yearlyMinor, currency) })}
            </AppText>
          </View>
          {summary.rows.map((row) => (
            <ListRow
              key={row.bill.id}
              icon={row.bill.isActive ? 'repeat' : 'pause-circle'}
              iconColor={row.bill.isActive ? 'primary' : 'textMuted'}
              title={row.bill.name}
              subtitle={[
                row.bill.provider && row.bill.provider !== row.bill.name ? row.bill.provider : null,
                t(`plan.bill.frequencies.${row.bill.frequency}`),
                !row.bill.isActive
                  ? t('subscriptions.paused')
                  : row.nextDate
                    ? t('subscriptions.renews', { date: shortDate(`${row.nextDate}T12:00:00`) })
                    : t('subscriptions.noMonth'),
              ]
                .filter(Boolean)
                .join(' · ')}
              value={money(row.bill.amountMinor, currency)}
              valueColor={row.bill.isActive ? 'text' : 'textMuted'}
              onPress={() => router.push({ pathname: '/plan/[kind]/[id]', params: { kind: 'bills', id: row.bill.id } })}
            />
          ))}
          <AppText variant="caption" color="textMuted">
            {t('subscriptions.tip')}
          </AppText>
        </>
      )}
      <Button variant="secondary" label={t('subscriptions.add')} onPress={add} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, padding: spacing(5), gap: spacing(2) },
});
