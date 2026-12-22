import { Stack, useLocalSearchParams } from 'expo-router';


import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useTransaction } from '@/features/transactions/api';
import { TransactionEditor } from '@/features/transactions/transaction-editor';
import { useTranslation } from '@/i18n';

/** Add a transaction. With ?refundOf=<expense id> it adds a refund for that expense. */
export default function NewTransactionScreen() {
  const { t } = useTranslation();
  const { refundOf } = useLocalSearchParams<{ refundOf?: string }>();
  const original = useTransaction(refundOf);

  return (
    <Screen keyboard edges={['bottom']}>
      <Stack.Screen options={{ title: refundOf ? t('transactions.refundTitle') : t('transactions.add') }} />
      {refundOf && !original.data ? <QueryStatus queries={[original]} /> : <TransactionEditor refundOf={original.data} />}
    </Screen>
  );
}
