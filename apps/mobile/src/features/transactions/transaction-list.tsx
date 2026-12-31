import type { Account, TransactionType } from '@masrofy/shared';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { QueryStatus } from '@/components/query-status';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { EmptyState } from '@/components/empty-state';
import { TextField } from '@/components/text-field';
import { useAccounts } from '@/features/accounts/api';
import { type Category, useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

import { useTransactions } from './api';
import { TransactionRow } from './transaction-row';

type TypeFilter = 'all' | TransactionType;
const TYPES: TypeFilter[] = ['all', 'expense', 'income', 'transfer', 'refund'];

/** Search (where / note) and a type filter, then the matching transactions, newest first. */
export function TransactionList() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  // Wait until typing pauses before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setQ(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const list = useTransactions({ q: q || undefined, type: type === 'all' ? undefined : type });
  const accounts = useAccounts(true);
  const categories = useCategories();
  const accountMap = useMemo(() => new Map<string, Account>((accounts.data ?? []).map((a) => [a.id, a])), [accounts.data]);
  const categoryMap = useMemo(
    () => new Map<string, Category>((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const filtered = Boolean(q) || type !== 'all';

  return (
    <View style={styles.container}>
      <TextField
        label={t('spending.search')}
        placeholder={t('spending.searchPlaceholder')}
        value={search}
        onChangeText={setSearch}
        returnKeyType="search"
        autoCorrect={false}
      />
      <ChipSelect<TypeFilter>
        options={TYPES.map((value) => ({
          value,
          label: value === 'all' ? t('spending.all') : t(`transactions.types.${value}`),
        }))}
        value={type}
        onChange={setType}
      />
      {list.isLoading || (list.isError && !list.data) ? (
        <QueryStatus queries={[list]} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={filtered ? 'search' : 'receipt-outline'}
          title={filtered ? t('spending.noMatches') : t('spending.title')}
          message={filtered ? t('spending.noMatchesHint') : t('spending.empty')}
        />
      ) : (
        items.map((item) => <TransactionRow key={item.id} item={item} accounts={accountMap} categories={categoryMap} />)
      )}
      {list.hasNextPage ? (
        <Button
          variant="ghost"
          label={t('spending.loadMore')}
          loading={list.isFetchingNextPage}
          onPress={() => void list.fetchNextPage()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ container: { gap: spacing(3) } });
