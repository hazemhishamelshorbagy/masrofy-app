import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { radius, spacing, useTheme } from '@/theme';

import { useTodayPrices } from './api';
import { priceText, signedPercent } from './format';

type Row = { key: string; name: string; value: string; change: number | null };

/** Today's gold, dollar and crypto prices, with the change since the day before and the source. */
export function TodayPrices() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useTodayPrices();
  if (!data || data.prices.length === 0) return null;

  const gold24 = data.prices.find((p) => p.symbol === 'GOLD24_EGP');
  const rows: Row[] = data.gold21
    ? [{ key: 'gold21', name: t('invest.prices.gold21'), value: priceText(data.gold21.priceMinor / 100, 'EGP'), change: gold24?.changeBps ?? null }]
    : [];
  for (const p of data.prices) {
    rows.push({ key: p.symbol, name: t(`invest.prices.names.${p.symbol}`, { defaultValue: p.name }), value: priceText(p.close, p.currency), change: p.changeBps });
  }
  const latest = data.prices.map((p) => p.date).sort().at(-1);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="label" color="textMuted">
        {t('invest.prices.title')}
      </AppText>
      {rows.map((r) => (
        <View key={r.key} style={styles.row} accessible accessibilityLabel={`${r.name} ${r.value}`}>
          <AppText style={styles.flex}>{r.name}</AppText>
          <AppText>{r.value}</AppText>
          <AppText
            variant="caption"
            color={r.change === null ? 'textMuted' : r.change >= 0 ? 'success' : 'danger'}
            style={styles.change}>
            {r.change === null ? '' : signedPercent(r.change)}
          </AppText>
        </View>
      ))}
      <AppText variant="caption" color="textMuted">
        {t('invest.prices.source', { date: latest })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, padding: spacing(4), gap: spacing(2) },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
  change: { minWidth: 52, textAlign: 'right' },
});
