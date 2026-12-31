import { NISAB_KARATS, parseAmount } from '@masrofy/shared';
import { router } from 'expo-router';
import { useState } from 'react';


import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ToggleRow } from '@/components/toggle-row';
import { parseDateInput } from '@/features/plan/parse';
import { useTodayPrices } from '@/features/invest/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useSaveZakatProfile, useZakat } from '@/features/zakat/api';
import { useTranslation } from '@/i18n';
import { minorToInput, money, nowIso } from '@/lib/format';

/** Gold price (for the nisab), the zakat start day, and whether to subtract debts due now. */
export default function ZakatSettingsScreen() {
  const zakat = useZakat();
  const z = zakat.data;
  if (!z) return <QueryStatus queries={[zakat]} />;
  return <ZakatSettingsForm profile={z.profile} />;
}

function ZakatSettingsForm({ profile }: { profile: NonNullable<ReturnType<typeof useZakat>['data']>['profile'] }) {
  const { t } = useTranslation();
  const save = useSaveZakatProfile();
  const errorMessage = useMoneyErrorMessage();
  const [today] = useState(() => nowIso().slice(0, 10));
  const [karat, setKarat] = useState<string>(String(profile?.nisabKarat ?? 21));
  const [price, setPrice] = useState(profile ? minorToInput(profile.goldPrice21Minor, 2) : '');
  const [hawl, setHawl] = useState(profile?.hawlStartDate ?? '');
  const [subtract, setSubtract] = useState(profile?.subtractDueDebts ?? true);
  const [errors, setErrors] = useState<{ price?: boolean; hawl?: boolean }>({});
  const { data: prices } = useTodayPrices();
  const live = prices?.gold21 ?? null;

  const submit = () => {
    const priceMinor = parseAmount(price, 'EGP');
    const hawlDate = hawl.trim() === '' ? null : parseDateInput(hawl);
    const next = { price: priceMinor === null, hawl: hawl.trim() !== '' && (hawlDate === null || hawlDate > today) };
    setErrors(next);
    if (next.price || next.hawl || priceMinor === null) return;
    save.mutate(
      {
        nisabKarat: Number(karat) as 21 | 24,
        goldPrice21Minor: priceMinor,
        // The fetched price keeps its own date; another new price is today's; an unchanged one keeps its date.
        goldPriceDate:
          live && live.priceMinor === priceMinor
            ? live.date
            : profile && profile.goldPrice21Minor === priceMinor
              ? profile.goldPriceDate
              : today,
        hawlStartDate: hawlDate,
        subtractDueDebts: subtract,
      },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <TextField
        label={t('zakat.form.price')}
        hint={t('zakat.form.priceHint')}
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
        placeholder="4200"
        error={errors.price ? t('transactions.errors.amount') : undefined}
      />
      {live ? (
        <Button
          variant="secondary"
          label={t('zakat.form.useLive', { price: money(live.priceMinor, 'EGP'), date: live.date })}
          onPress={() => setPrice(minorToInput(live.priceMinor, 2))}
        />
      ) : null}
      <ChipSelect
        label={t('zakat.form.karat')}
        options={NISAB_KARATS.map((k) => ({ value: String(k), label: `${k}K` }))}
        value={karat}
        onChange={setKarat}
      />
      <AppText variant="caption" color="textMuted">
        {t('zakat.form.karatHint')}
      </AppText>
      <TextField
        label={t('common.optional', { label: t('zakat.form.hawl') })}
        hint={t('zakat.form.hawlHint')}
        value={hawl}
        onChangeText={setHawl}
        placeholder="2026-06-01"
        error={errors.hawl ? t('transactions.errors.date') : undefined}
      />
      <ToggleRow label={t('zakat.form.subtract')} hint={t('zakat.form.subtractHint')} value={subtract} onChange={setSubtract} />
      {save.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(save.error)}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={save.isPending} onPress={submit} />
    </Screen>
  );
}
