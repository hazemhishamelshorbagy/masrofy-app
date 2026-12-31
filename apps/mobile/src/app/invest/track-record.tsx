import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useTrackRecord } from '@/features/invest/api';
import { percent, signedPercent } from '@/features/invest/format';
import { useTranslation } from '@/i18n';
import { radius, softShadow, spacing, useTheme } from '@/theme';

/** How each strategy did on each asset: tested on data it wasn't built on, and live in the app. */
export default function TrackRecordScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const record = useTrackRecord();
  const data = record.data;
  if (!data) return <QueryStatus queries={[record]} />;

  return (
    <Screen edges={['bottom']}>
      <AppText color="textMuted">{t('invest.trackIntro')}</AppText>
      {data.length === 0 ? (
        <EmptyState icon="ribbon-outline" title={t('invest.trackEmptyTitle')} message={t('invest.trackEmpty')} />
      ) : (
        data.map((r) => (
          <View key={`${r.strategyKey}-${r.asset.symbol}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText variant="subtitle">
              {r.asset.name} · {t(`invest.strategies.${r.strategyKey}`, { defaultValue: r.strategyKey })}
            </AppText>
            <AppText variant="caption" color={r.enabled ? 'success' : 'textMuted'}>
              {r.enabled ? t('invest.on') : t('invest.off')}
            </AppText>
            <AppText color="textMuted">
              {t('invest.backtestLine', {
                n: r.backtest.outSignals,
                hit: percent(r.backtest.outHitRateBps),
                avg: signedPercent(r.backtest.outAvgNetBps),
                base: signedPercent(r.backtest.outBaselineBps),
                from: r.backtest.splitDate.slice(0, 4),
                to: r.backtest.toDate.slice(0, 4),
              })}
            </AppText>
            <AppText color="textMuted">
              {r.live.signals === 0
                ? t('invest.liveNone')
                : t('invest.liveLine', { n: r.live.signals, hits: r.live.hits, avg: signedPercent(r.live.avgNetBps) })}
            </AppText>
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(1) },
});
