import { parseAmount } from '@masrofy/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useAccounts } from '@/features/accounts/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { usePayZakat } from '@/features/zakat/api';
import { useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';

const NO_ACCOUNT = 'none';

/** Record zakat paid; from an account it also becomes an expense (Charity & sadaqa). */
export default function PayZakatScreen() {
  const { t } = useTranslation();
  const { left } = useLocalSearchParams<{ left?: string }>();
  const base = useAuthStore((s) => s.user?.baseCurrency ?? 'EGP');
  const { data: accounts = [] } = useAccounts();
  const pay = usePayZakat();
  const errorMessage = useMoneyErrorMessage();
  const [amount, setAmount] = useState(() => (Number(left) > 0 ? minorToInput(Number(left), 2) : ''));
  const [recipient, setRecipient] = useState('');
  const [accountId, setAccountId] = useState(NO_ACCOUNT);
  const [invalid, setInvalid] = useState(false);
  // Zakat is counted in the base currency, so only those accounts can pay it here.
  const options = [
    { value: NO_ACCOUNT, label: t('debts.noAccount') },
    ...accounts.filter((a) => a.currency === base).map((a) => ({ value: a.id, label: a.name })),
  ];

  const submit = () => {
    const value = parseAmount(amount, 'EGP');
    setInvalid(value === null);
    if (value === null) return;
    pay.mutate(
      { amountMinor: value, recipient: recipient.trim() || undefined, ...(accountId !== NO_ACCOUNT && { accountId }) },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <TextField
        label={`${t('transactions.amount')} (${base})`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0"
        error={invalid ? t('transactions.errors.amount') : undefined}
      />
      <TextField label={t('common.optional', { label: t('zakat.form.recipient') })} value={recipient} onChangeText={setRecipient} />
      {options.length > 1 ? <ChipSelect label={t('debts.fromAccount')} options={options} value={accountId} onChange={setAccountId} /> : null}
      <AppText variant="caption" color="textMuted">
        {t('zakat.payHint')}
      </AppText>
      {pay.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(pay.error)}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={pay.isPending} onPress={submit} />
    </Screen>
  );
}
