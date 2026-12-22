import type { HoldingDto } from '@masrofy/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useHoldings } from '@/features/holdings/api';
import { holdingAmount, holdingTitle } from '@/features/holdings/holding-text';
import { signedPercent } from '@/features/invest/format';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

const ICONS = {
  gold: 'diamond',
  silver: 'ellipse',
  fx: 'cash',
  crypto: 'logo-bitcoin',
  stock: 'stats-chart',
  certificate: 'document-text',
  fund: 'pie-chart',
} as const;

/** What the user bought, worth today at the latest prices, and the gain or loss. */
export default function HoldingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const holdings = useHoldings();
  const data = holdings.data;
  if (!data) return <QueryStatus queries={[holdings]} />;

  const gain = data.totalGainMinor;
  const subtitle = (h: HoldingDto) => {
    if (h.certificate) {
      if (h.certificate.matured) return t('holdings.matured', { date: h.certificate.maturesOn });
      return h.certificate.nextPayout
        ? t('holdings.nextPayout', { amount: money(h.certificate.nextPayout.amountMinor, 'EGP'), date: h.certificate.nextPayout.date })
        : undefined;
    }
    if (h.gainMinor === null) return t('holdings.noPrice');
    const pct = h.costMinor > 0 ? ` (${signedPercent(Math.round((h.gainMinor / h.costMinor) * 10_000))})` : '';
    const text = t(h.gainMinor >= 0 ? 'holdings.gain' : 'holdings.loss', { amount: money(Math.abs(h.gainMinor), 'EGP') }) + pct;
    return h.kind === 'fund' ? `${text} · ${t('holdings.priceOf', { date: h.priceOn })}` : text;
  };
  const open = (h: HoldingDto) => router.push({ pathname: '/holdings/edit', params: { id: h.id } });

  return (
    <Screen edges={['bottom']}>
      <AppText color="textMuted">{t('holdings.intro')}</AppText>
      {data.items.length > 0 ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText variant="label" color="textMuted">
            {t('holdings.worthToday')}
          </AppText>
          <AppText variant="hero">{money(data.totalValueMinor, 'EGP')}</AppText>
          <AppText color={gain >= 0 ? 'success' : 'danger'}>
            {t(gain >= 0 ? 'holdings.totalGain' : 'holdings.totalLoss', { amount: money(Math.abs(gain), 'EGP'), cost: money(data.totalCostMinor, 'EGP') })}
          </AppText>
          {data.unpricedCount > 0 ? (
            <AppText variant="caption" color="warning">
              {t('holdings.unpriced', { count: data.unpricedCount })}
            </AppText>
          ) : null}
        </View>
      ) : (
        <EmptyState icon="wallet-outline" title={t('holdings.emptyTitle')} message={t('holdings.empty')} />
      )}
      {data.items.map((h) => (
        <ListRow
          key={h.id}
          icon={ICONS[h.kind]}
          title={holdingTitle(h, t)}
          subtitle={[holdingAmount(h, t), subtitle(h)].filter(Boolean).join(' · ')}
          value={h.valueMinor !== null ? money(h.valueMinor, 'EGP') : '—'}
          onPress={() => open(h)}
        />
      ))}
      {data.sold.length > 0 ? (
        <>
          <AppText variant="subtitle">{t('holdings.soldSection')}</AppText>
          <AppText color={data.realizedGainMinor >= 0 ? 'success' : 'danger'}>
            {t(data.realizedGainMinor >= 0 ? 'holdings.realizedGain' : 'holdings.realizedLoss', {
              amount: money(Math.abs(data.realizedGainMinor), 'EGP'),
            })}
          </AppText>
          {data.sold.map((h) => (
            <ListRow
              key={h.id}
              icon={ICONS[h.kind]}
              title={holdingTitle(h, t)}
              subtitle={`${holdingAmount(h, t)} · ${t('holdings.soldOn', { date: h.sale!.soldOn })}`}
              value={t(h.gainMinor! >= 0 ? 'holdings.gain' : 'holdings.loss', { amount: money(Math.abs(h.gainMinor!), 'EGP') })}
              onPress={() => open(h)}
            />
          ))}
        </>
      ) : null}
      <Button label={t('holdings.add')} onPress={() => router.push('/holdings/edit')} />
      <Button variant="secondary" label={t('compare.title')} onPress={() => router.push('/invest/compare')} />
      <AppText variant="caption" color="textMuted">
        {t('holdings.note')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, padding: spacing(5), gap: spacing(1) },
});
