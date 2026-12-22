import { router } from 'expo-router';


import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useAccounts } from '@/features/accounts/api';
import { NetWorthCard } from '@/features/accounts/net-worth-card';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';

export default function AccountsScreen() {
  const { t } = useTranslation();
  const accountsQuery = useAccounts(true);
  const accounts = accountsQuery.data;

  return (
    <Screen edges={['bottom']}>
      <NetWorthCard />
      {!accounts ? <QueryStatus queries={[accountsQuery]} /> : null}
      {accounts?.length === 0 ? (
        <EmptyState icon="wallet-outline" title={t('accounts.title')} message={t('accounts.empty')} />
      ) : null}
      {accounts?.map((a) => (
        <ListRow
          key={a.id}
          icon={a.type === 'card' ? 'card' : a.type === 'cash' ? 'cash' : a.type === 'wallet' ? 'phone-portrait' : 'business'}
          title={a.name}
          subtitle={[t(`accounts.types.${a.type}`), a.provider, a.isArchived ? t('accounts.archived') : null]
            .filter(Boolean)
            .join(' · ')}
          value={money(a.balanceMinor, a.currency)}
          valueColor={a.balanceMinor < 0 ? 'danger' : 'text'}
          onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: a.id } })}
        />
      ))}
      <Button label={t('accounts.add')} onPress={() => router.push('/accounts/new')} />
    </Screen>
  );
}
