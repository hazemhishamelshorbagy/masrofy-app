import { holdingAmountUnits, parseAmount } from '@masrofy/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';


import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useAccounts } from '@/features/accounts/api';
import { useHoldings, useSellHolding } from '@/features/holdings/api';
import { holdingAmount, holdingTitle, parseQuantity } from '@/features/holdings/holding-text';
import { parseDateInput } from '@/features/plan/parse';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { parseGrams } from '@/features/zakat/grams';
import { useTranslation } from '@/i18n';
import { money, nowIso } from '@/lib/format';

const NONE = 'none';

/** Sell all or part of something (or break a certificate), and say which account the money went into. */
export default function SellHoldingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const holdings = useHoldings();
  const data = holdings.data;
  const { data: allAccounts = [] } = useAccounts();
  const sell = useSellHolding(id);
  const errorMessage = useMoneyErrorMessage();
  const today = nowIso().slice(0, 10);
  const [whole, setWhole] = useState('all');
  const [part, setPart] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [account, setAccount] = useState(NONE);
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const item = data?.items.find((h) => h.id === id);
  if (!item) return <QueryStatus queries={[holdings]} />;
  const total = holdingAmountUnits(item);
  const gold = item.kind === 'gold' || item.kind === 'silver';
  const accounts = allAccounts.filter((a) => a.currency === 'EGP');

  const submit = () => {
    const amountMinor = parseAmount(amount, 'EGP');
    const soldOn = parseDateInput(date);
    const partUnits = whole === 'part' ? (gold ? parseGrams(part) : parseQuantity(part)) : undefined;
    const next = {
      amount: amountMinor === null,
      date: soldOn === null || soldOn > today || soldOn < item.boughtOn,
      part:
        whole === 'part' &&
        (!partUnits || total === null || partUnits >= total || (item.kind === 'stock' && !Number.isInteger(partUnits))),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || amountMinor === null || !soldOn) return;
    sell.mutate(
      { soldOn, amountMinor, toAccountId: account === NONE ? null : account, ...(partUnits ? { part: partUnits } : {}) },
      { onSuccess: () => router.dismissTo('/holdings') },
    );
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText variant="title">{holdingTitle(item, t)}</AppText>
      <AppText color="textMuted">
        {holdingAmount(item, t)}
        {item.valueMinor !== null ? ` · ${t('holdings.sell.worth', { amount: money(item.valueMinor, 'EGP') })}` : ''}
      </AppText>
      {total !== null ? (
        <ChipSelect
          label={t('holdings.sell.howMuch')}
          options={[
            { value: 'all', label: t('holdings.sell.all') },
            { value: 'part', label: t('holdings.sell.part') },
          ]}
          value={whole}
          onChange={setWhole}
        />
      ) : (
        <AppText variant="caption" color="textMuted">
          {t('holdings.sell.certificateHint')}
        </AppText>
      )}
      {whole === 'part' && total !== null ? (
        <TextField
          label={t(gold ? 'holdings.sell.partGrams' : 'holdings.sell.partUnits')}
          value={part}
          onChangeText={setPart}
          keyboardType="decimal-pad"
          error={errors.part ? t('holdings.sell.partError') : undefined}
        />
      ) : null}
      <TextField
        label={t('holdings.sell.amount')}
        hint={t('holdings.sell.amountHint')}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.amount ? t('transactions.errors.amount') : undefined}
      />
      <TextField
        label={t('holdings.sell.date')}
        value={date}
        onChangeText={setDate}
        placeholder={today}
        error={errors.date ? t('transactions.errors.date') : undefined}
      />
      <ChipSelect
        label={t('holdings.sell.into')}
        options={[{ value: NONE, label: t('holdings.sell.noAccount') }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
        value={account}
        onChange={setAccount}
      />
      <AppText variant="caption" color="textMuted">
        {t(account === NONE ? 'holdings.sell.noAccountHint' : 'holdings.sell.intoHint')}
      </AppText>
      {sell.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(sell.error)}
        </AppText>
      ) : null}
      <Button label={t('holdings.sell.save')} loading={sell.isPending} onPress={submit} />
    </Screen>
  );
}
