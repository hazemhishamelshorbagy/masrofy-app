import type { Account } from '@masrofy/shared';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useAccounts } from '@/features/accounts/api';
import { type Category, useCategories } from '@/features/reference/api';
import { TransactionRow } from '@/features/transactions/transaction-row';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

import { useRecentTransactions } from './api';

/** The last 5 transactions, with a link to the full list. */
export function RecentTransactions() {
  const { t } = useTranslation();
  const { data: items = [] } = useRecentTransactions();
  const accounts = useAccounts(true);
  const categories = useCategories();
  const accountMap = useMemo(() => new Map<string, Account>((accounts.data ?? []).map((a) => [a.id, a])), [accounts.data]);
  const categoryMap = useMemo(
    () => new Map<string, Category>((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('home.recent')}
        </AppText>
        <Pressable accessibilityRole="link" accessibilityLabel={t('home.seeAll')} onPress={() => router.push('/spending')} hitSlop={12}>
          <AppText variant="label" color="primary">
            {t('home.seeAll')}
          </AppText>
        </Pressable>
      </View>
      {items.length === 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('home.noRecent')}
        </AppText>
      ) : (
        items.map((item) => <TransactionRow key={item.id} item={item} accounts={accountMap} categories={categoryMap} />)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing(2) },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
