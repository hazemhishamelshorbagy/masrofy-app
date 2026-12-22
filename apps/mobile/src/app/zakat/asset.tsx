import {
  CURRENCY_CODES,
  type CurrencyCode,
  GOLD_KARATS,
  minorDigits,
  parseAmount,
  ZAKAT_ASSET_KINDS,
  type ZakatAssetKind,
} from '@masrofy/shared';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';


import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useDeleteZakatAsset, useSaveZakatAsset, useZakat } from '@/features/zakat/api';
import { gramsText, parseGrams } from '@/features/zakat/grams';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';
import { minorToInput } from '@/lib/format';

/** Add or edit gold (grams + karat) or other wealth that counts for zakat (certificates, stocks…). */
export default function ZakatAssetScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const zakat = useZakat();
  const z = zakat.data;
  if (!z) return <QueryStatus queries={[zakat]} />;
  const asset = id ? z.assets.find((a) => a.id === id) : undefined;
  return <AssetForm key={asset?.id ?? 'new'} asset={asset} baseCurrency={z.baseCurrency} />;
}

type Asset = NonNullable<ReturnType<typeof useZakat>['data']>['assets'][number];

function AssetForm({ asset, baseCurrency }: { asset?: Asset; baseCurrency: string }) {
  const { t } = useTranslation();
  const save = useSaveZakatAsset(asset?.id);
  const remove = useDeleteZakatAsset();
  const errorMessage = useMoneyErrorMessage();
  const [kind, setKind] = useState<ZakatAssetKind>(asset?.kind ?? 'gold');
  const [label, setLabel] = useState(asset?.label ?? '');
  const [grams, setGrams] = useState(asset?.milligrams ? gramsText(asset.milligrams) : '');
  const [karat, setKarat] = useState(String(asset?.karat ?? 21));
  const [currency, setCurrency] = useState<string>(asset?.currency ?? baseCurrency);
  const [amount, setAmount] = useState(
    asset?.valueMinor && asset.currency ? minorToInput(asset.valueMinor, minorDigits(asset.currency as CurrencyCode)) : '',
  );
  const [errors, setErrors] = useState<{ grams?: boolean; amount?: boolean; label?: boolean }>({});
  const gold = kind === 'gold';

  const submit = () => {
    if (gold) {
      const mg = parseGrams(grams);
      setErrors({ grams: mg === null });
      if (mg === null) return;
      save.mutate({ kind: 'gold', label: label.trim() || undefined, milligrams: mg, karat: Number(karat) as 24 | 21 | 18 }, { onSuccess: () => router.back() });
      return;
    }
    const value = parseAmount(amount, currency as CurrencyCode);
    const name = label.trim() || t(`zakat.kinds.${kind}`);
    setErrors({ amount: value === null });
    if (value === null) return;
    save.mutate({ kind, label: name, currency, valueMinor: value }, { onSuccess: () => router.back() });
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <Stack.Screen options={{ title: asset ? t('zakat.editAsset') : t('zakat.addAsset') }} />
      <ChipSelect<ZakatAssetKind>
        label={t('zakat.form.kind')}
        options={ZAKAT_ASSET_KINDS.map((k) => ({ value: k, label: t(`zakat.kinds.${k}`) }))}
        value={kind}
        onChange={setKind}
      />
      <AppText variant="caption" color="textMuted">
        {t(`zakat.kindHints.${kind}`)}
      </AppText>
      {gold ? (
        <>
          <TextField
            label={t('zakat.form.grams')}
            value={grams}
            onChangeText={setGrams}
            keyboardType="decimal-pad"
            placeholder="12.5"
            error={errors.grams ? t('zakat.form.gramsError') : undefined}
          />
          <ChipSelect
            label={t('zakat.form.goldKarat')}
            options={GOLD_KARATS.map((k) => ({ value: String(k), label: `${k}K` }))}
            value={karat}
            onChange={setKarat}
          />
        </>
      ) : (
        <>
          <TextField
            label={t('transactions.amount')}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            error={errors.amount ? t('transactions.errors.amount') : undefined}
          />
          <ChipSelect
            label={t('zakat.form.currency')}
            options={CURRENCY_CODES.map((code) => ({ value: code, label: code }))}
            value={currency}
            onChange={setCurrency}
          />
        </>
      )}
      <TextField label={t('common.optional', { label: t('plan.name') })} value={label} onChangeText={setLabel} />
      {save.error ?? remove.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(save.error ?? remove.error)}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={save.isPending} onPress={submit} />
      {asset ? (
        <Button
          variant="ghost"
          label={t('common.delete')}
          onPress={async () => {
            if (await confirmAsync(t('common.confirmDelete'), t('common.delete'), t('common.cancel'))) {
              remove.mutate(asset.id, { onSuccess: () => router.back() });
            }
          }}
        />
      ) : null}
    </Screen>
  );
}
