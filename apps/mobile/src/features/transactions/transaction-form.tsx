import type { Account, CurrencyCode, Transaction, TransactionInput } from '@masrofy/shared';
import { minorDigits } from '@masrofy/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { TextField } from '@/components/text-field';
import { parseDateInput } from '@/features/plan/parse';
import { useSavings } from '@/features/savings/api';
import type { Category } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { localDayIso, minorToInput, nowIso, shortDate } from '@/lib/format';
import { spacing } from '@/theme';

import { matchMerchants, useMerchants } from './api';
import { buildTransactionInput, type DraftErrors, type DraftValues, type Kind } from './build-input';

const OTHER_DAY = 'other';

/** "2026-12-05" typed by the user → noon that day with the phone's offset (noon avoids time-zone edges). */
export function otherDayIso(date: string, now: string): string {
  return `${date}T12:00:00${now.slice(19)}`;
}

type Props = {
  accounts: Account[];
  categories: Category[];
  baseCurrency: CurrencyCode;
  existing?: Transaction;
  refundOf?: Transaction;
  saving: boolean;
  error?: string;
  onSubmit: (input: TransactionInput) => void;
};

function initialValues(today: string, existing?: Transaction, refundOf?: Transaction, accounts: Account[] = []): DraftValues {
  const digits = existing ? minorDigits(existing.currency as CurrencyCode) : 2;
  return {
    // Purchases and sales of holdings are edited from "What I own", never here.
    kind: refundOf ? 'refund' : existing && existing.type !== 'invest' && existing.type !== 'divest' ? existing.type : 'expense',
    amount: existing ? minorToInput(existing.amountMinor, digits) : '',
    accountId: existing?.accountId ?? (refundOf ? refundOf.accountId : accounts[0]?.id),
    toAccountId: existing?.toAccountId ?? undefined,
    toAmount: existing?.toAmountMinor && existing.toCurrency
      ? minorToInput(existing.toAmountMinor, minorDigits(existing.toCurrency as CurrencyCode))
      : '',
    categoryId: existing?.categoryId ?? undefined,
    merchant: existing?.merchant ?? '',
    note: existing?.note ?? '',
    rate: existing?.fxRateToBase && existing.fxRateToBase !== '1' ? existing.fxRateToBase : '',
    occurredAt: existing?.occurredAt ?? today,
    paidFrom: existing?.paidFrom ? `${existing.paidFrom.kind}:${existing.paidFrom.id}` : '',
  };
}

export function TransactionForm({ accounts, categories, baseCurrency, existing, refundOf, saving, error, onSubmit }: Props) {
  const { t } = useTranslation();
  // Fixed once when the form opens, so the "Today" chip stays selected.
  const [today] = useState(() => nowIso());
  const [yesterday] = useState(() => localDayIso(1));
  const [v, setV] = useState<DraftValues>(() => initialValues(today, existing, refundOf, accounts));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [otherDay, setOtherDay] = useState<string | null>(null);
  const [otherDayError, setOtherDayError] = useState(false);
  const { data: merchants = [] } = useMerchants();
  const { data: savings } = useSavings();
  // Editing a field clears its error message right away.
  const set = <K extends keyof DraftValues>(key: K, value: DraftValues[K]) => {
    setV((old) => ({ ...old, [key]: value }));
    setErrors((old) => (key in old ? { ...old, [key]: undefined } : old));
  };

  const isRefund = v.kind === 'refund';
  const refundOfId = refundOf?.id ?? existing?.refundOfId ?? undefined;
  const refundCurrency = refundOf?.currency ?? (existing?.type === 'refund' ? existing.currency : undefined);
  const usable = refundCurrency ? accounts.filter((a) => a.currency === refundCurrency) : accounts;
  const account = accounts.find((a) => a.id === v.accountId);
  const toAccount = accounts.find((a) => a.id === v.toAccountId);
  const accountOptions = usable.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }));
  const wantedKinds = v.kind === 'income' ? ['income'] : ['expense', 'bill'];
  const categoryOptions = categories.filter((c) => wantedKinds.includes(c.kind)).map((c) => ({ value: c.id, label: c.name }));
  const days = [
    { value: today, label: t('common.today') },
    { value: yesterday, label: t('common.yesterday') },
    ...(existing ? [{ value: existing.occurredAt, label: shortDate(existing.occurredAt) }] : []),
  ];
  const err = (key: keyof DraftErrors) => (errors[key] ? t(errors[key]) : undefined);
  const suggestions = v.kind === 'expense' ? matchMerchants(merchants, v.merchant) : [];
  // "Paid from savings": pots with money in them (and the one already chosen).
  const pots = [
    ...(savings?.funds ?? []).map((f) => ({ value: `fund:${f.fund.id}`, label: f.fund.name, saved: f.status.savedMinor })),
    ...(savings?.goals ?? []).map((g) => ({ value: `goal:${g.goal.id}`, label: g.goal.name, saved: g.progress.savedMinor })),
  ].filter((p) => p.saved > 0 || p.value === v.paidFrom);
  const potOptions = pots.length ? [{ value: '', label: t('transactions.notFromSavings') }, ...pots.map(({ value, label }) => ({ value, label }))] : [];

  const submit = () => {
    let occurredAt = v.occurredAt;
    if (otherDay !== null) {
      const date = parseDateInput(otherDay);
      // A day in the future is almost always a typo.
      const valid = date !== null && date <= today.slice(0, 10);
      setOtherDayError(!valid);
      if (!valid) return;
      occurredAt = otherDayIso(date, today);
    }
    const result = buildTransactionInput({ ...v, occurredAt }, {
      accountCurrency: account?.currency as CurrencyCode | undefined,
      toAccountCurrency: toAccount?.currency as CurrencyCode | undefined,
      baseCurrency,
      refundOfId,
    });
    setErrors(result.errors ?? {});
    if (result.input) onSubmit(result.input);
  };

  return (
    <View style={styles.form}>
      {isRefund ? (
        <AppText color="textMuted">
          {refundOf
            ? t('transactions.refundOf', { what: refundOf.merchant ?? shortDate(refundOf.occurredAt) })
            : t('transactions.types.refund')}
        </AppText>
      ) : (
        <ChipSelect<Kind>
          options={(['expense', 'income', 'transfer'] as const).map((k) => ({ value: k, label: t(`transactions.types.${k}`) }))}
          value={v.kind}
          onChange={(k) => set('kind', k)}
        />
      )}
      <TextField
        label={account ? `${t('transactions.amount')} (${account.currency})` : t('transactions.amount')}
        value={v.amount}
        onChangeText={(x) => set('amount', x)}
        keyboardType="decimal-pad"
        placeholder="0"
        error={err('amount')}
      />
      <ChipSelect
        label={v.kind === 'transfer' ? t('transactions.fromAccount') : t('transactions.account')}
        options={accountOptions}
        value={v.accountId}
        onChange={(id) => set('accountId', id)}
        error={err('accountId')}
      />
      {v.kind === 'transfer' ? (
        <>
          <ChipSelect
            label={t('transactions.toAccount')}
            options={accountOptions.filter((o) => o.value !== v.accountId)}
            value={v.toAccountId}
            onChange={(id) => set('toAccountId', id)}
            error={err('toAccountId')}
          />
          {toAccount && account && toAccount.currency !== account.currency ? (
            <TextField
              label={t('transactions.toAmount', { currency: toAccount.currency })}
              value={v.toAmount}
              onChangeText={(x) => set('toAmount', x)}
              keyboardType="decimal-pad"
              error={err('toAmount')}
            />
          ) : null}
        </>
      ) : null}
      {v.kind === 'expense' || v.kind === 'income' ? (
        <>
          <ChipSelect
            label={t('transactions.category')}
            options={categoryOptions}
            value={v.categoryId}
            onChange={(id) => set('categoryId', id)}
            error={err('categoryId')}
          />
          {account && account.currency !== baseCurrency ? (
            <TextField
              label={t('transactions.fxRate', { from: account.currency, to: baseCurrency })}
              hint={t('transactions.fxRateHint')}
              value={v.rate}
              onChangeText={(x) => set('rate', x)}
              keyboardType="decimal-pad"
              error={err('rate')}
            />
          ) : null}
          <TextField
            label={t('common.optional', { label: t('transactions.merchant') })}
            value={v.merchant}
            onChangeText={(x) => set('merchant', x)}
          />
          {suggestions.length ? (
            <ChipSelect
              label={t('transactions.usedBefore')}
              options={suggestions.map((m) => ({ value: m.merchant, label: m.merchant }))}
              value={undefined}
              onChange={(name) => {
                set('merchant', name);
                const known = suggestions.find((m) => m.merchant === name)?.categoryId;
                if (known && categoryOptions.some((c) => c.value === known)) set('categoryId', known);
              }}
            />
          ) : null}
        </>
      ) : null}
      <ChipSelect
        label={t('transactions.date')}
        options={[...days, { value: OTHER_DAY, label: t('transactions.otherDay') }]}
        value={otherDay !== null ? OTHER_DAY : v.occurredAt}
        onChange={(d) => {
          if (d === OTHER_DAY) {
            setOtherDay((old) => old ?? today.slice(0, 10));
          } else {
            setOtherDay(null);
            set('occurredAt', d);
          }
        }}
      />
      {otherDay !== null ? (
        <TextField
          label={t('transactions.otherDayLabel')}
          value={otherDay}
          onChangeText={(x) => {
            setOtherDay(x);
            setOtherDayError(false);
          }}
          placeholder="2026-12-05"
          keyboardType="numbers-and-punctuation"
          error={otherDayError ? t('transactions.errors.date') : undefined}
        />
      ) : null}
      {v.kind === 'expense' && potOptions.length ? (
        <View style={styles.group}>
          <ChipSelect label={t('transactions.paidFrom')} options={potOptions} value={v.paidFrom} onChange={(x) => set('paidFrom', x)} />
          {v.paidFrom ? (
            <AppText variant="caption" color="textMuted">
              {t('transactions.paidFromHint')}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <TextField label={t('common.optional', { label: t('transactions.note') })} value={v.note} onChangeText={(x) => set('note', x)} />
      {error ? (
        <AppText color="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={saving} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing(4) }, group: { gap: spacing(2) } });
