import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { AccountForm } from '@/features/accounts/account-form';
import { useSaveAccount } from '@/features/accounts/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';

export default function NewAccountScreen() {
  const save = useSaveAccount();
  const errorMessage = useMoneyErrorMessage();
  return (
    <Screen keyboard edges={['bottom']}>
      <AccountForm
        saving={save.isPending}
        error={errorMessage(save.error)}
        onSubmit={(values) => save.mutate(values, { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
