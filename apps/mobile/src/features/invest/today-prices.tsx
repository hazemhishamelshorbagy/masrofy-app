import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { radius, softShadow, spacing, useTheme } from '@/theme';

import { useTodayPrices } from './api';
import { priceText, signedPercent } from './format';

type Row = { key: string; name: string; value: string; change: number | null; group: 'metals' | 'money' | 'stocks' };

const GROUPS = ['metals', 'money', 'stocks'] as const;
const groupOf = (symbol: string): Row['group'] =>
  symbol.startsWith('EGX_') ? 'stocks' : symbol.startsWith('GOLD') || symbol.startsWith('SILVER') ? 'metals' : 'money';

/** Today's prices (gold and silver, dollar and crypto, EGX stocks), with the change since the day before. */
export function TodayPrices() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useTodayPrices();
  if (!data || data.prices.length === 0) return null;

  const gold24 = data.prices.find((p) => p.symbol === 'GOLD24_EGP');
  const rows: Row[] = data.gold21
    ? [
        {
          key: 'gold21',
          name: t('invest.prices.gold21'),
          value: priceText(data.gold21.priceMinor / 100, 'EGP'),
          change: gold24?.changeBps ?? null,
          group: 'metals',
        },
      ]
    : [];
  for (const p of data.prices) {
    rows.push({
      key: p.symbol,
      name: t(`invest.prices.names.${p.symbol}`, { defaultValue: p.name }),
      value: priceText(p.close, p.currency),
      change: p.changeBps,
      group: groupOf(p.symbol),
    });
  }
  const latest = data.prices.map((p) => p.date).sort().at(-1);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="label" color="textMuted">
        {t('invest.prices.title')}
      </AppText>
      {GROUPS.filter((g) => rows.some((r) => r.group === g)).map((g) => (
        <View key={g} style={styles.group}>
          <AppText variant="caption" color="textMuted">
            {t(`invest.prices.groups.${g}`)}
          </AppText>
          {rows
            .filter((r) => r.group === g)
            .map((r) => (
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
        </View>
      ))}
      <AppText variant="caption" color="textMuted">
        {t('invest.prices.source', { date: latest })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(2) },
  group: { gap: spacing(2) },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
  change: { minWidth: 52, textAlign: 'right' },
});
