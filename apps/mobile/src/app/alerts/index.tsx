import type { PriceAlert } from '@masrofy/shared';
import { router } from 'expo-router';


import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { alertCurrency, alertHitText, alertTitle } from '@/features/alerts/alert-text';
import { useAlerts, useDeleteAlert, useRearmAlert } from '@/features/alerts/api';
import { priceText } from '@/features/invest/format';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';

/** The watchlist: "tell me when…" alerts on prices, shown in the app when reached. */
export default function AlertsScreen() {
  const { t } = useTranslation();
  const alerts = useAlerts();
  const data = alerts.data;
  const rearm = useRearmAlert();
  const remove = useDeleteAlert();
  if (!data) return <QueryStatus queries={[alerts]} />;

  const subtitle = (a: PriceAlert) => {
    if (a.status !== 'waiting') return alertHitText(a, t);
    return a.price === null
      ? t('alerts.noPrice')
      : t('alerts.now', { price: priceText(a.price, alertCurrency(a.assetSymbol)), date: a.priceDate });
  };

  const actions = async (a: PriceAlert) => {
    // Reached ones can be watched again; any can be deleted.
    if (a.status !== 'waiting' && (await confirmAsync(t('alerts.rearmConfirm'), t('alerts.rearm'), t('common.cancel')))) {
      rearm.mutate(a.id);
      return;
    }
    if (await confirmAsync(t('alerts.deleteConfirm'), t('common.delete'), t('common.cancel'))) remove.mutate(a.id);
  };

  return (
    <Screen edges={['bottom']}>
      <AppText color="textMuted">{t('alerts.intro')}</AppText>
      {data.length === 0 ? <EmptyState icon="notifications-outline" title={t('alerts.emptyTitle')} message={t('alerts.empty')} /> : null}
      {data.map((a) => (
        <ListRow
          key={a.id}
          icon={a.status === 'waiting' ? 'notifications-outline' : 'checkmark-circle'}
          iconColor={a.status === 'hit' ? 'success' : undefined}
          title={alertTitle(a, t)}
          subtitle={subtitle(a)}
          value={t(`alerts.status.${a.status}`)}
          onPress={() => actions(a)}
        />
      ))}
      <Button label={t('alerts.add')} onPress={() => router.push('/alerts/new')} />
      <AppText variant="caption" color="textMuted">
        {t('alerts.note')}
      </AppText>
    </Screen>
  );
}
