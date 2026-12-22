import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

import { useNetWorth } from './api';

type Props = { linkToAccounts?: boolean };

/** "Net worth: EGP 12,345.00" — everything you own minus card debts, in EGP. */
export function NetWorthCard({ linkToAccounts = false }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useNetWorth();
  const total = data ? money(data.totalMinor, data.baseCurrency) : '—';

  return (
    <Pressable
      accessibilityRole={linkToAccounts ? 'button' : undefined}
      accessibilityLabel={`${t('home.netWorth')}: ${total}`}
      disabled={!linkToAccounts}
      onPress={() => router.push('/accounts')}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="label" color="textMuted">
        {t('home.netWorth')}
      </AppText>
      <AppText variant="title">{total}</AppText>
      {data && data.holdingsMinor !== 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('home.netWorthSplit', { accounts: money(data.accountsTotalMinor, data.baseCurrency), holdings: money(data.holdingsMinor, data.baseCurrency) })}
        </AppText>
      ) : null}
      {data?.missingRates.length ? (
        <AppText variant="caption" color="warning">
          {t('home.netWorthMissing', { currencies: data.missingRates.join(', ') })}
        </AppText>
      ) : null}
      {linkToAccounts ? (
        <AppText variant="label" color="primary">
          {t('home.seeAccounts')}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, padding: spacing(5), gap: spacing(1) },
});
