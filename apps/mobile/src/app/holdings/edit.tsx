import {
  CERTIFICATE_PAYOUTS,
  type CertificatePayout,
  CRYPTO_HOLDING_SYMBOLS,
  HOLDING_KARATS,
  HOLDING_KINDS,
  SILVER_FINENESS,
  type SilverFineness,
  STOCK_HOLDING_SYMBOLS,
  type HoldingDto,
  type HoldingInput,
  type HoldingKind,
  parseAmount,
} from '@masrofy/shared';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';


import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useAccounts } from '@/features/accounts/api';
import { useDeleteHolding, useHoldings, useSaveHolding, useUnsellHolding } from '@/features/holdings/api';
import { holdingAmount, holdingTitle, parsePercentBps, parseQuantity } from '@/features/holdings/holding-text';
import { parseDateInput } from '@/features/plan/parse';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { gramsText, parseGrams } from '@/features/zakat/grams';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';
import { minorToInput, money, nowIso } from '@/lib/format';

const TERMS = ['3', '6', '12', '36', '60'] as const;
/** "No account": bought with money the app doesn't track. */
const NONE = 'none';

type Prefill = { kind?: string; karat?: string; fineness?: string; asset?: string; cost?: string };

/** Add or edit a holding: gold, dollars, crypto, a bank certificate or a fund. A sold one shows its sale. */
export default function HoldingEditScreen() {
  const { id, ...prefill } = useLocalSearchParams<{ id?: string } & Prefill>();
  const holdings = useHoldings();
  const data = holdings.data;
  if (id && !data) return <QueryStatus queries={[holdings]} />;
  const item = id ? [...(data?.items ?? []), ...(data?.sold ?? [])].find((h) => h.id === id) : undefined;
  if (item?.sale) return <SoldHolding item={item} />;
  return <HoldingForm key={item?.id ?? 'new'} item={item} prefill={prefill} />;
}

function SoldHolding({ item }: { item: HoldingDto }) {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts(true);
  const unsell = useUnsellHolding();
  const remove = useDeleteHolding();
  const errorMessage = useMoneyErrorMessage();
  const sale = item.sale!;
  const gain = item.gainMinor ?? 0;
  const account = accounts.find((a) => a.id === sale.toAccountId);
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t('holdings.soldTitle') }} />
      <AppText variant="title">{holdingTitle(item, t)}</AppText>
      <AppText color="textMuted">{holdingAmount(item, t)}</AppText>
      <AppText>{t('holdings.soldFor', { amount: money(sale.amountMinor, 'EGP'), date: sale.soldOn, cost: money(item.costMinor, 'EGP') })}</AppText>
      <AppText color={gain >= 0 ? 'success' : 'danger'}>
        {t(gain >= 0 ? 'holdings.gain' : 'holdings.loss', { amount: money(Math.abs(gain), 'EGP') })}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {account ? t('holdings.soldInto', { account: account.name }) : t('holdings.soldNoAccount')}
      </AppText>
      {unsell.error ?? remove.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(unsell.error ?? remove.error)}
        </AppText>
      ) : null}
      <Button
        variant="secondary"
        label={t('holdings.unsell')}
        loading={unsell.isPending}
        onPress={() => unsell.mutate(item.id, { onSuccess: () => router.back() })}
      />
      <Button
        variant="ghost"
        label={t('common.delete')}
        onPress={async () => {
          if (await confirmAsync(t('holdings.deleteConfirm'), t('common.delete'), t('common.cancel'))) {
            remove.mutate(item.id, { onSuccess: () => router.back() });
          }
        }}
      />
    </Screen>
  );
}

function HoldingForm({ item, prefill }: { item?: HoldingDto; prefill: Prefill }) {
  const { t } = useTranslation();
  const save = useSaveHolding(item?.id);
  const remove = useDeleteHolding();
  const errorMessage = useMoneyErrorMessage();
  const { data: allAccounts = [] } = useAccounts();
  const accounts = allAccounts.filter((a) => a.currency === 'EGP');
  const today = nowIso().slice(0, 10);
  const startKind = (HOLDING_KINDS as readonly string[]).includes(prefill.kind ?? '') ? (prefill.kind as HoldingKind) : 'gold';
  const prefillCost = prefill.cost && /^\d+$/.test(prefill.cost) ? minorToInput(Number(prefill.cost), 2) : '';

  const [kind, setKind] = useState<HoldingKind>(item?.kind ?? startKind);
  const [grams, setGrams] = useState(item?.kind === 'gold' || item?.kind === 'silver' ? gramsText(item.milligrams) : '');
  const [fineness, setFineness] = useState(String(item?.kind === 'silver' ? item.fineness : (prefill.fineness ?? 999)));
  const [stock, setStock] = useState<string>(
    item?.kind === 'stock' ? item.assetSymbol : (STOCK_HOLDING_SYMBOLS as readonly string[]).includes(prefill.asset ?? '') ? prefill.asset! : STOCK_HOLDING_SYMBOLS[0],
  );
  const [karat, setKarat] = useState(String(item?.kind === 'gold' ? item.karat : (prefill.karat ?? 21)));
  const [crypto, setCrypto] = useState<string>(item?.kind === 'crypto' ? item.assetSymbol : (prefill.asset ?? 'BTC_USDT'));
  const [quantity, setQuantity] = useState(item && 'quantity' in item ? String(item.quantity) : '');
  const [cost, setCost] = useState(item ? minorToInput(item.costMinor, 2) : prefillCost);
  const [date, setDate] = useState(item?.boughtOn ?? today);
  const [name, setName] = useState(item?.kind === 'certificate' || item?.kind === 'fund' ? (item.label ?? '') : '');
  const [rate, setRate] = useState(item?.kind === 'certificate' ? String(item.rateBps / 100) : '');
  const [term, setTerm] = useState(String(item?.kind === 'certificate' ? item.termMonths : 12));
  const [payout, setPayout] = useState<CertificatePayout>(item?.kind === 'certificate' ? item.payout : 'monthly');
  const [unitPrice, setUnitPrice] = useState(item?.kind === 'fund' ? minorToInput(item.unitPriceMinor, 2) : '');
  const [priceOn, setPriceOn] = useState(item?.kind === 'fund' ? item.priceOn : today);
  const [account, setAccount] = useState(item?.paidFromAccountId ?? NONE);
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const submit = () => {
    const costMinor = parseAmount(cost, 'EGP');
    const boughtOn = parseDateInput(date);
    const common = {
      label: null,
      costMinor: costMinor ?? 0,
      boughtOn: boughtOn ?? '',
      paidFromAccountId: account === NONE ? null : account,
    };
    const next: Record<string, boolean> = { cost: costMinor === null, date: boughtOn === null || boughtOn > today };
    let input: HoldingInput | null = null;
    if (kind === 'gold') {
      const mg = parseGrams(grams);
      next.grams = mg === null;
      if (mg) input = { kind, ...common, milligrams: mg, karat: Number(karat) as 24 | 21 | 18 };
    } else if (kind === 'silver') {
      const mg = parseGrams(grams);
      next.grams = mg === null;
      if (mg) input = { kind, ...common, milligrams: mg, fineness: Number(fineness) as SilverFineness };
    } else if (kind === 'stock') {
      const q = parseQuantity(quantity);
      next.quantity = q === null || !Number.isInteger(q);
      if (q && Number.isInteger(q)) input = { kind, ...common, assetSymbol: stock as (typeof STOCK_HOLDING_SYMBOLS)[number], quantity: q };
    } else if (kind === 'fx' || kind === 'crypto') {
      const q = parseQuantity(quantity);
      next.quantity = q === null;
      if (q) {
        input =
          kind === 'fx'
            ? { kind, ...common, assetSymbol: 'USD_EGP', quantity: q }
            : { kind, ...common, assetSymbol: crypto as 'BTC_USDT' | 'ETH_USDT', quantity: q };
      }
    } else if (kind === 'certificate') {
      const bps = parsePercentBps(rate);
      next.rate = bps === null;
      next.name = name.trim() === '';
      next.cost = next.cost || costMinor === 0;
      if (bps) input = { kind, ...common, label: name.trim(), rateBps: bps, termMonths: Number(term), payout };
    } else {
      const q = parseQuantity(quantity);
      const price = parseAmount(unitPrice, 'EGP');
      const priceDate = parseDateInput(priceOn);
      next.quantity = q === null;
      next.name = name.trim() === '';
      next.unitPrice = !price;
      next.priceOn = priceDate === null || priceDate > today;
      if (q && price && priceDate) input = { kind, ...common, label: name.trim(), quantity: q, unitPriceMinor: price, priceOn: priceDate };
    }
    setErrors(next);
    if (Object.values(next).some(Boolean) || !input) return;
    save.mutate(input, { onSuccess: () => router.back() });
  };

  const certificate = kind === 'certificate';
  const fund = kind === 'fund';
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
          <TextField
            label={t('zakat.form.grams')}
            value={grams}
            onChangeText={setGrams}
            keyboardType="decimal-pad"
            placeholder="10"
            error={errors.grams ? t('zakat.form.gramsError') : undefined}
          />
          <ChipSelect
            label={t('zakat.form.goldKarat')}
            options={HOLDING_KARATS.map((k) => ({ value: String(k), label: `${k}K` }))}
            value={karat}
            onChange={setKarat}
          />
        </>
      ) : null}
      {kind === 'silver' ? (
        <>
          <TextField
            label={t('zakat.form.grams')}
            value={grams}
            onChangeText={setGrams}
            keyboardType="decimal-pad"
            placeholder="100"
            error={errors.grams ? t('zakat.form.gramsError') : undefined}
          />
          <ChipSelect
            label={t('holdings.form.fineness')}
            options={SILVER_FINENESS.map((f) => ({ value: String(f), label: t(`holdings.fineness.${f}`) }))}
            value={fineness}
            onChange={setFineness}
          />
        </>
      ) : null}
      {kind === 'stock' ? (
        <ChipSelect
          label={t('holdings.form.stock')}
          options={STOCK_HOLDING_SYMBOLS.map((s) => ({ value: s, label: t(`invest.prices.names.${s}`) }))}
          value={stock}
          onChange={setStock}
        />
      ) : null}
      {kind === 'crypto' ? (
        <ChipSelect
          label={t('holdings.form.coin')}
          options={CRYPTO_HOLDING_SYMBOLS.map((s) => ({ value: s, label: t(`invest.prices.names.${s}`) }))}
          value={crypto}
          onChange={setCrypto}
        />
      ) : null}
      {certificate || fund ? (
        <TextField
          label={t(fund ? 'holdings.form.fundName' : 'holdings.form.bank')}
          value={name}
          onChangeText={setName}
          placeholder={fund ? t('holdings.form.fundPlaceholder') : 'CIB'}
          error={errors.name ? t(fund ? 'holdings.form.fundNameError' : 'holdings.form.bankError') : undefined}
        />
      ) : null}
      {kind === 'fx' || kind === 'crypto' || kind === 'stock' || fund ? (
        <TextField
          label={t(
            kind === 'fx' ? 'holdings.form.dollars' : fund ? 'holdings.form.units' : kind === 'stock' ? 'holdings.form.shares' : 'holdings.form.coins',
          )}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType={kind === 'stock' ? 'number-pad' : 'decimal-pad'}
          placeholder={kind === 'fx' ? '500' : fund || kind === 'stock' ? '100' : '0.01'}
          error={errors.quantity ? t(kind === 'stock' ? 'holdings.form.sharesError' : 'transactions.errors.amount') : undefined}
        />
      ) : null}
      {fund ? (
        <>
          <TextField
            label={t('holdings.form.unitPrice')}
            hint={t('holdings.form.unitPriceHint')}
            value={unitPrice}
            onChangeText={setUnitPrice}
            keyboardType="decimal-pad"
            placeholder="150"
            error={errors.unitPrice ? t('transactions.errors.amount') : undefined}
          />
          <TextField
            label={t('holdings.form.priceOn')}
            value={priceOn}
            onChangeText={setPriceOn}
            placeholder={today}
            error={errors.priceOn ? t('transactions.errors.date') : undefined}
          />
        </>
      ) : null}
      {certificate ? (
        <>
          <TextField
            label={t('holdings.form.rate')}
            value={rate}
            onChangeText={setRate}
            keyboardType="decimal-pad"
            placeholder="22"
            error={errors.rate ? t('holdings.form.rateError') : undefined}
          />
          <ChipSelect
            label={t('holdings.form.term')}
            options={TERMS.map((m) => ({ value: m, label: t('holdings.months', { count: Number(m) }) }))}
            value={term}
            onChange={setTerm}
          />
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
      <ChipSelect
        label={t('holdings.form.paidFrom')}
        options={[{ value: NONE, label: t('holdings.form.noAccount') }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
        value={account}
        onChange={setAccount}
      />
      <AppText variant="caption" color="textMuted">
        {t(account === NONE ? 'holdings.form.noAccountHint' : 'holdings.form.paidFromHint')}
      </AppText>
      {save.error ?? remove.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(save.error ?? remove.error)}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={save.isPending} onPress={submit} />
      {item ? (
        <>
          <Button
            variant="secondary"
            label={t(certificate ? 'holdings.sell.certificateAction' : 'holdings.sell.action')}
            onPress={() => router.push({ pathname: '/holdings/sell', params: { id: item.id } })}
          />
          <Button
            variant="ghost"
            label={t('common.delete')}
            onPress={async () => {
              if (await confirmAsync(t('holdings.deleteConfirm'), t('common.delete'), t('common.cancel'))) {
                remove.mutate(item.id, { onSuccess: () => router.back() });
              }
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}
