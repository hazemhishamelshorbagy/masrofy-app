import {
  CERTIFICATE_PAYOUTS,
  type CertificatePayout,
  CRYPTO_HOLDING_SYMBOLS,
  HOLDING_KARATS,
  HOLDING_KINDS,
  type HoldingDto,
  type HoldingInput,
  type HoldingKind,
  parseAmount,
} from '@masrofy/shared';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useDeleteHolding, useHoldings, useSaveHolding } from '@/features/holdings/api';
import { parsePercentBps, parseQuantity } from '@/features/holdings/holding-text';
import { parseDateInput } from '@/features/plan/parse';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { gramsText, parseGrams } from '@/features/zakat/grams';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';
import { minorToInput, nowIso } from '@/lib/format';

const TERMS = ['3', '6', '12', '36', '60'] as const;

/** Add or edit a holding: gold, dollars, crypto or a bank certificate. */
export default function HoldingEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useHoldings();
  if (id && !data) return <ActivityIndicator />;
  const item = id ? data?.items.find((h) => h.id === id) : undefined;
  return <HoldingForm key={item?.id ?? 'new'} item={item} />;
}

function HoldingForm({ item }: { item?: HoldingDto }) {
  const { t } = useTranslation();
  const save = useSaveHolding(item?.id);
  const remove = useDeleteHolding();
  const errorMessage = useMoneyErrorMessage();
  const [kind, setKind] = useState<HoldingKind>(item?.kind ?? 'gold');
  const [grams, setGrams] = useState(item?.kind === 'gold' ? gramsText(item.milligrams) : '');
  const [karat, setKarat] = useState(String(item?.kind === 'gold' ? item.karat : 21));
  const [crypto, setCrypto] = useState<string>(item?.kind === 'crypto' ? item.assetSymbol : 'BTC_USDT');
  const [quantity, setQuantity] = useState(item?.kind === 'fx' || item?.kind === 'crypto' ? String(item.quantity) : '');
  const [cost, setCost] = useState(item ? minorToInput(item.costMinor, 2) : '');
  const [date, setDate] = useState(item?.boughtOn ?? nowIso().slice(0, 10));
  const [bank, setBank] = useState(item?.kind === 'certificate' ? (item.label ?? '') : '');
  const [rate, setRate] = useState(item?.kind === 'certificate' ? String(item.rateBps / 100) : '');
  const [term, setTerm] = useState(String(item?.kind === 'certificate' ? item.termMonths : 12));
  const [payout, setPayout] = useState<CertificatePayout>(item?.kind === 'certificate' ? item.payout : 'monthly');
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const submit = () => {
    const costMinor = parseAmount(cost, 'EGP');
    const boughtOn = parseDateInput(date);
    const common = { label: null, costMinor: costMinor ?? 0, boughtOn: boughtOn ?? '' };
    const next: Record<string, boolean> = { cost: costMinor === null, date: boughtOn === null || boughtOn > nowIso().slice(0, 10) };
    let input: HoldingInput | null = null;
    if (kind === 'gold') {
      const mg = parseGrams(grams);
      next.grams = mg === null;
      if (mg) input = { kind, ...common, milligrams: mg, karat: Number(karat) as 24 | 21 | 18 };
    } else if (kind === 'fx' || kind === 'crypto') {
      const q = parseQuantity(quantity);
      next.quantity = q === null;
      if (q) input = kind === 'fx' ? { kind, ...common, assetSymbol: 'USD_EGP', quantity: q } : { kind, ...common, assetSymbol: crypto as 'BTC_USDT' | 'ETH_USDT', quantity: q };
    } else {
      const bps = parsePercentBps(rate);
      next.rate = bps === null;
      next.bank = bank.trim() === '';
      next.cost = next.cost || costMinor === 0;
      if (bps) input = { kind, ...common, label: bank.trim(), rateBps: bps, termMonths: Number(term), payout };
    }
    setErrors(next);
    if (Object.values(next).some(Boolean) || !input) return;
    save.mutate(input, { onSuccess: () => router.back() });
  };

  const certificate = kind === 'certificate';
  return (
    <Screen keyboard edges={['bottom']}>
      <Stack.Screen options={{ title: item ? t('holdings.edit') : t('holdings.add') }} />
      {item ? null : (
        <ChipSelect<HoldingKind>
          label={t('holdings.form.kind')}
          options={HOLDING_KINDS.map((k) => ({ value: k, label: t(`holdings.kinds.${k}`) }))}
          value={kind}
          onChange={setKind}
        />
      )}
      {kind === 'gold' ? (
        <>
          <TextField label={t('zakat.form.grams')} value={grams} onChangeText={setGrams} keyboardType="decimal-pad" placeholder="10" error={errors.grams ? t('zakat.form.gramsError') : undefined} />
          <ChipSelect label={t('zakat.form.goldKarat')} options={HOLDING_KARATS.map((k) => ({ value: String(k), label: `${k}K` }))} value={karat} onChange={setKarat} />
        </>
      ) : null}
      {kind === 'crypto' ? (
        <ChipSelect
          label={t('holdings.form.coin')}
          options={CRYPTO_HOLDING_SYMBOLS.map((s) => ({ value: s, label: t(`invest.prices.names.${s}`) }))}
          value={crypto}
          onChange={setCrypto}
        />
      ) : null}
      {kind === 'fx' || kind === 'crypto' ? (
        <TextField
          label={t(kind === 'fx' ? 'holdings.form.dollars' : 'holdings.form.coins')}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="decimal-pad"
          placeholder={kind === 'fx' ? '500' : '0.01'}
          error={errors.quantity ? t('transactions.errors.amount') : undefined}
        />
      ) : null}
      {certificate ? (
        <>
          <TextField label={t('holdings.form.bank')} value={bank} onChangeText={setBank} placeholder="CIB" error={errors.bank ? t('holdings.form.bankError') : undefined} />
          <TextField label={t('holdings.form.rate')} value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="22" error={errors.rate ? t('holdings.form.rateError') : undefined} />
          <ChipSelect label={t('holdings.form.term')} options={TERMS.map((m) => ({ value: m, label: t('holdings.months', { count: Number(m) }) }))} value={term} onChange={setTerm} />
          <ChipSelect<CertificatePayout>
            label={t('holdings.form.payout')}
            options={CERTIFICATE_PAYOUTS.map((p) => ({ value: p, label: t(`holdings.payouts.${p}`) }))}
            value={payout}
            onChange={setPayout}
          />
        </>
      ) : null}
      <TextField
        label={t(certificate ? 'holdings.form.principal' : 'holdings.form.cost')}
        hint={certificate ? undefined : t('holdings.form.costHint')}
        value={cost}
        onChangeText={setCost}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.cost ? t('transactions.errors.amount') : undefined}
      />
      <TextField
        label={t(certificate ? 'holdings.form.started' : 'holdings.form.bought')}
        value={date}
        onChangeText={setDate}
        placeholder="2026-06-01"
        error={errors.date ? t('transactions.errors.date') : undefined}
      />
      {save.error ?? remove.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(save.error ?? remove.error)}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={save.isPending} onPress={submit} />
      {item ? (
        <Button
          variant="ghost"
          label={t('common.delete')}
          onPress={async () => {
            if (await confirmAsync(t('common.confirmDelete'), t('common.delete'), t('common.cancel'))) {
              remove.mutate(item.id, { onSuccess: () => router.back() });
            }
          }}
        />
      ) : null}
    </Screen>
  );
}
