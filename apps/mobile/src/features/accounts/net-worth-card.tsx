import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { AppText } from '@/components/app-text';
import { GradientCard } from '@/components/gradient-card';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';

import { useNetWorth } from './api';

type Props = { linkToAccounts?: boolean };

/** "Total balance: EGP 12,345.00" on the purple gradient card: everything you own minus card debts, in EGP. */
export function NetWorthCard({ linkToAccounts = false }: Props) {
  const { t } = useTranslation();
  const { data } = useNetWorth();
  const total = data ? money(data.totalMinor, data.baseCurrency) : '—';

  return (
    <Pressable
      accessibilityRole={linkToAccounts ? 'button' : undefined}
      accessibilityLabel={`${t('home.totalBalance')}: ${total}`}
      disabled={!linkToAccounts}
      onPress={() => router.push('/accounts')}
      style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      <GradientCard>
        <AppText variant="label" color="onPrimary">
          {t('home.totalBalance')}
        </AppText>
        <AppText variant="hero" color="onPrimary">
          {total}
        </AppText>
        {data && data.holdingsMinor !== 0 ? (
          <AppText variant="caption" color="onPrimary">
            {t('home.netWorthSplit', { accounts: money(data.accountsTotalMinor, data.baseCurrency), holdings: money(data.holdingsMinor, data.baseCurrency) })}
          </AppText>
        ) : null}
        {data?.missingRates.length ? (
          <AppText variant="caption" color="onPrimary">
            {t('home.netWorthMissing', { currencies: data.missingRates.join(', ') })}
          </AppText>
        ) : null}
        {linkToAccounts ? (
          <AppText variant="label" color="onPrimary" style={{ textDecorationLine: 'underline' }}>
            {t('home.seeAccounts')}
          </AppText>
        ) : null}
      </GradientCard>
    </Pressable>
  );
}
