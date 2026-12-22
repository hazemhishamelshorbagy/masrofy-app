import { ALERT_SYMBOLS, type AlertDirection, type AlertSymbol } from '@masrofy/shared';
import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { alertCurrency, alertName } from '@/features/alerts/alert-text';
import { useCreateAlert } from '@/features/alerts/api';
import { parseQuantity } from '@/features/holdings/holding-text';
import { priceText } from '@/features/invest/format';
import { useTodayPrices } from '@/features/invest/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';

/** "Tell me when 21K gold drops below 5,300": pick a price, a direction and a number. */
export default function NewAlertScreen() {
  const { t } = useTranslation();
  const create = useCreateAlert();
  const errorMessage = useMoneyErrorMessage();
  const { data: today } = useTodayPrices();
  const [symbol, setSymbol] = useState<AlertSymbol>('GOLD21_EGP');
  const [direction, setDirection] = useState<AlertDirection>('below');
  const [target, setTarget] = useState('');
  const [error, setError] = useState(false);

  const latest =
    symbol === 'GOLD21_EGP'
      ? today?.gold21
        ? today.gold21.priceMinor / 100
        : null
      : (today?.prices.find((p) => p.symbol === symbol)?.close ?? null);
  const currency = alertCurrency(symbol);

  const submit = () => {
    const value = parseQuantity(target);
    setError(value === null);
    if (value === null) return;
    create.mutate({ assetSymbol: symbol, direction, target: value }, { onSuccess: () => router.back() });
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <ChipSelect<AlertSymbol>
        label={t('alerts.form.what')}
        options={ALERT_SYMBOLS.map((s) => ({ value: s, label: alertName(s, t) }))}
        value={symbol}
        onChange={setSymbol}
      />
      <AppText color="textMuted">
        {latest === null ? t('alerts.noPrice') : t('alerts.form.nowIs', { price: priceText(latest, currency) })}
      </AppText>
      <ChipSelect<AlertDirection>
        label={t('alerts.form.when')}
        options={[
          { value: 'below', label: t('alerts.form.below') },
          { value: 'above', label: t('alerts.form.above') },
        ]}
        value={direction}
        onChange={setDirection}
      />
      <TextField
        label={t('alerts.form.price', { currency })}
        value={target}
        onChangeText={setTarget}
        keyboardType="decimal-pad"
        placeholder={latest === null ? '' : String(Math.round(latest * (direction === 'below' ? 0.97 : 1.03)))}
        error={error ? t('transactions.errors.amount') : undefined}
      />
      {create.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(create.error)}
        </AppText>
      ) : null}
      <Button label={t('alerts.form.save')} loading={create.isPending} onPress={submit} />
    </Screen>
  );
}
