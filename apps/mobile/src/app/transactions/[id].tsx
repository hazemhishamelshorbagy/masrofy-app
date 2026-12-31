import { router, useLocalSearchParams } from 'expo-router';


import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useDeleteTransaction, useTransaction } from '@/features/transactions/api';
import { TransactionEditor } from '@/features/transactions/transaction-editor';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';

export default function EditTransactionScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useTransaction(id);
  const transaction = query.data;
  const remove = useDeleteTransaction();
  const errorMessage = useMoneyErrorMessage();

  if (!transaction) return <QueryStatus queries={[query]} />;

  const onDelete = async () => {
    if (await confirmAsync(t('common.confirmDelete'), t('common.delete'), t('common.cancel'))) {
      remove.mutate(id, { onSuccess: () => router.back() });
    }
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <TransactionEditor existing={transaction} />
      {transaction.type === 'expense' ? (
        <Button
          variant="secondary"
          label={t('transactions.refund')}
          onPress={() => router.push({ pathname: '/transactions/new', params: { refundOf: transaction.id } })}
        />
      ) : null}
      {remove.error ? <AppText color="danger">{errorMessage(remove.error)}</AppText> : null}
      <Button variant="ghost" label={t('common.delete')} loading={remove.isPending} onPress={onDelete} />
    </Screen>
  );
}
