import { router, useLocalSearchParams } from 'expo-router';


import { Button } from '@/components/button';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { AccountForm } from '@/features/accounts/account-form';
import { useAccounts, useDeleteAccount, useSaveAccount } from '@/features/accounts/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';

export default function EditAccountScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const accountsQuery = useAccounts(true);
  const accounts = accountsQuery.data;
  const save = useSaveAccount(id);
  const remove = useDeleteAccount();
  const errorMessage = useMoneyErrorMessage();
  const account = accounts?.find((a) => a.id === id);

  if (!account) return <QueryStatus queries={[accountsQuery]} />;

  const onDelete = async () => {
    if (await confirmAsync(t('common.confirmDelete'), t('common.delete'), t('common.cancel'))) {
      remove.mutate(id, { onSuccess: () => router.back() });
    }
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <AccountForm
        account={account}
        saving={save.isPending}
        error={errorMessage(save.error ?? remove.error)}
        onSubmit={({ currency: _currency, ...values }) => save.mutate(values, { onSuccess: () => router.back() })}
      />
      <Button
        variant="secondary"
        label={account.isArchived ? t('accounts.unarchive') : t('accounts.archive')}
        onPress={() => save.mutate({ isArchived: !account.isArchived }, { onSuccess: () => router.back() })}
      />
      <Button variant="ghost" label={t('common.delete')} loading={remove.isPending} onPress={onDelete} />
    </Screen>
  );
}
