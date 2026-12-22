import { parseAmount } from '@masrofy/shared';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { type PotKind, useContribute } from '@/features/savings/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';
import { localDayIso, nowIso } from '@/lib/format';

/** Put money aside for a goal/fund (dir=in) or take some out (dir=out). */
export default function MoveMoneyScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ kind: string; id: string; dir: string }>();
  const kind: PotKind = params.kind === 'fund' ? 'fund' : 'goal';
  const out = params.dir === 'out';
  const contribute = useContribute(kind, params.id);
  const errorMessage = useMoneyErrorMessage();
  const [today] = useState(() => nowIso());
  const [yesterday] = useState(() => localDayIso(1));
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [day, setDay] = useState(today);
  const [invalid, setInvalid] = useState(false);

  const submit = () => {
    const value = parseAmount(amount, 'EGP');
    setInvalid(value === null);
    if (value === null) return;
    contribute.mutate(
      { amountMinor: out ? -value : value, note: note.trim() || undefined, occurredAt: day },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <Stack.Screen options={{ title: out ? t('savings.takeOut') : t('savings.addMoney') }} />
      <AppText color="textMuted">{out ? t('savings.takeOutHint') : t('savings.addHint')}</AppText>
      <TextField
        label={t('transactions.amount')}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0"
        error={invalid ? t('transactions.errors.amount') : undefined}
      />
      <ChipSelect
        label={t('transactions.date')}
        options={[
          { value: today, label: t('common.today') },
          { value: yesterday, label: t('common.yesterday') },
        ]}
        value={day}
        onChange={setDay}
      />
      <TextField label={t('common.optional', { label: t('transactions.note') })} value={note} onChangeText={setNote} />
      {contribute.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(contribute.error)}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={contribute.isPending} onPress={submit} />
    </Screen>
  );
}
