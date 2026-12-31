import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useCompareCertificate } from '@/features/holdings/api';
import { bpsText, parsePercentBps } from '@/features/holdings/holding-text';
import { signedPercent } from '@/features/invest/format';
import { useTranslation } from '@/i18n';
import { radius, softShadow, spacing, useTheme } from '@/theme';

const TERMS = ['3', '6', '12', '36', '60'] as const;

/** A bank certificate's rate against inflation, and what gold and the dollar did over the same time. */
export default function CompareCertificateScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [rate, setRate] = useState('');
  const [term, setTerm] = useState('12');
  const [asked, setAsked] = useState<{ rateBps: number; termMonths: number } | null>(null);
  const [error, setError] = useState(false);
  const comparison = useCompareCertificate(asked);
  const { data, isFetching } = comparison;

  const compare = () => {
    const bps = parsePercentBps(rate);
    setError(bps === null);
    if (bps !== null) setAsked({ rateBps: bps, termMonths: Number(term) });
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText color="textMuted">{t('compare.intro')}</AppText>
      <TextField label={t('holdings.form.rate')} value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="22" error={error ? t('holdings.form.rateError') : undefined} />
      <ChipSelect label={t('holdings.form.term')} options={TERMS.map((m) => ({ value: m, label: t('holdings.months', { count: Number(m) }) }))} value={term} onChange={setTerm} />
      <Button label={t('compare.action')} loading={isFetching} onPress={compare} />
      {(isFetching || comparison.isError) && !data ? <QueryStatus queries={[comparison]} compact /> : null}
      {data ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText variant="subtitle">
            {t('compare.certificate', { rate: bpsText(data.rateBps), total: signedPercent(data.termReturnBps), count: data.termMonths })}
          </AppText>
          {data.realYearlyBps === null ? (
            <>
              <AppText color="textMuted">{t('compare.noInflation')}</AppText>
              <Button variant="ghost" label={t('compare.setInflation')} onPress={() => router.push('/inflation')} />
            </>
          ) : (
            <AppText color={data.realYearlyBps >= 0 ? 'success' : 'danger'}>
              {t(data.realYearlyBps >= 0 ? 'compare.beatsInflation' : 'compare.losesToInflation', {
                inflation: bpsText(data.inflationBps!),
                real: signedPercent(data.realYearlyBps),
              })}
            </AppText>
          )}
          <AppText variant="label" color="textMuted">
            {t('compare.pastTitle', { count: data.termMonths })}
          </AppText>
          {data.past.map((p) => {
            const name = t(`invest.prices.names.${p.symbol}`, { defaultValue: p.name });
            return p.returnBps === null ? (
              <View key={p.symbol}>
                <AppText>{name}</AppText>
                <AppText variant="caption" color="textMuted">
                  {t('compare.notEnough', { since: p.historySince })}
                </AppText>
              </View>
            ) : (
              <View key={p.symbol} style={styles.row}>
                <AppText style={styles.flex}>{name}</AppText>
                <AppText color={p.returnBps >= 0 ? 'success' : 'danger'}>{signedPercent(p.returnBps)}</AppText>
              </View>
            );
          })}
          <AppText variant="caption" color="textMuted">
            {t('compare.note')}
          </AppText>
        </View>
      ) : null}
      <AppText variant="caption" color="textMuted">
        {t('chances.disclaimer')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(2) },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
});
