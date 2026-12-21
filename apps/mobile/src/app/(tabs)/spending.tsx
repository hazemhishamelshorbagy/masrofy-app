import type { Account } from '@masrofy/shared';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { useAccounts } from '@/features/accounts/api';
import { type Category, useCategories } from '@/features/reference/api';
import { useTransactions } from '@/features/transactions/api';
import { TransactionRow } from '@/features/transactions/transaction-row';
import { useTranslation } from '@/i18n';
import { spacing, useTheme } from '@/theme';

export default function SpendingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const list = useTransactions();
  const accounts = useAccounts(true);
  const categories = useCategories();

  const accountMap = useMemo(() => new Map<string, Account>((accounts.data ?? []).map((a) => [a.id, a])), [accounts.data]);
  const categoryMap = useMemo(
    () => new Map<string, Category>((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]} edges={['top']}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <AppText variant="title" accessibilityRole="header">
            {t('spending.title')}
          </AppText>
        }
        renderItem={({ item }) => <TransactionRow item={item} accounts={accountMap} categories={categoryMap} />}
        ListEmptyComponent={
          list.isLoading ? (
            <ActivityIndicator />
          ) : (
            <EmptyState icon="receipt-outline" title={t('spending.title')} message={t('spending.empty')} />
          )
        }
        ListFooterComponent={
          list.hasNextPage ? (
            <Button
              variant="ghost"
              label={t('spending.loadMore')}
              loading={list.isFetchingNextPage}
              onPress={() => void list.fetchNextPage()}
            />
          ) : (
            <View style={styles.fabSpace} />
          )
        }
        refreshing={list.isRefetching}
        onRefresh={() => void list.refetch()}
      />
      <Fab label={t('transactions.add')} onPress={() => router.push('/transactions/new')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing(5), gap: spacing(3) },
  fabSpace: { height: 80 },
});
