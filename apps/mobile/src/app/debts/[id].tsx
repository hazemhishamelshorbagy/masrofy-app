import { extraPaymentEffect, parseAmount, payoffTime } from '@masrofy/shared';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { GradientCard } from '@/components/gradient-card';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useAccounts } from '@/features/accounts/api';
import { useDebtPayments, usePayDebt, useUndoDebtPayment } from '@/features/debts/api';
import { monthAfter } from '@/features/debts/payoff-text';
import { usePlan } from '@/features/plan/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';
import { minorToInput, money, shortDate } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

const NO_ACCOUNT = 'none';

/** One debt: when it ends, what paying a bit more does, record a payment, and the payment history. */
export default function DebtScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const planQuery = usePlan();
  const plan = planQuery.data;
  const { data: payments = [] } = useDebtPayments(id);
  const { data: accounts = [] } = useAccounts();
  const pay = usePayDebt(id);
  const undo = useUndoDebtPayment();
  const errorMessage = useMoneyErrorMessage();
  const debt = plan?.debts.find((d) => d.id === id);
  const [extra, setExtra] = useState('');
  const [amount, setAmount] = useState(() => (debt ? minorToInput(Math.min(debt.instalmentMinor, debt.remainingMinor), 2) : ''));
  const [accountId, setAccountId] = useState<string>(NO_ACCOUNT);
  const [invalid, setInvalid] = useState(false);

  if (!plan) return <QueryStatus queries={[planQuery]} />;
  if (!debt) return null;

  const c = 'EGP';
  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];
  const time = payoffTime({ balanceMinor: debt.remainingMinor, paymentMinor: debt.instalmentMinor, interestRateBps: debt.interestRateBps });
  const extraMinor = parseAmount(extra, c);
  const effect = extraMinor ? extraPaymentEffect({ balanceMinor: debt.remainingMinor, paymentMinor: debt.instalmentMinor, interestRateBps: debt.interestRateBps }, extraMinor) : null;
  // A card payment from an account is a transfer (the purchases already counted), so cards don't offer it.
  const accountOptions =
    debt.kind === 'credit_card'
      ? []
      : [
          { value: NO_ACCOUNT, label: t('debts.noAccount') },
          ...accounts.map((a) => ({ value: a.id, label: a.name })),
        ];

  const submit = () => {
    const value = parseAmount(amount, c);
    setInvalid(value === null);
    if (value === null) return;
    pay.mutate(
      { amountMinor: value, ...(accountId !== NO_ACCOUNT && { accountId }) },
      { onSuccess: () => setAmount(minorToInput(Math.min(debt.instalmentMinor, Math.max(0, debt.remainingMinor - value)), 2)) },
    );
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <Stack.Screen options={{ title: debt.name }} />
      <GradientCard>
        <AppText variant="label" color="textMuted">
          {t('debts.leftLabel')}
        </AppText>
        <AppText variant="hero">{money(debt.remainingMinor, c)}</AppText>
        <AppText>
          {debt.remainingMinor === 0
            ? t('debts.paidOff')
            : time
              ? t('debts.endsDetail', { month: monthAfter(time.months), count: time.months, amount: money(debt.instalmentMinor, c) })
              : t('debts.never')}
        </AppText>
        {time && time.totalInterestMinor > 0 ? (
          <AppText variant="caption" color="textMuted">
            {t('debts.interestTotal', { amount: money(time.totalInterestMinor, c) })}
          </AppText>
        ) : null}
        {!debt.interestRateBps ? (
          <AppText variant="caption" color="textMuted">
            {t('debts.noInterestSet')}
          </AppText>
        ) : null}
      </GradientCard>

      {debt.remainingMinor > 0 ? (
        <View style={card}>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('debts.whatIf')}
          </AppText>
          <TextField label={t('debts.extraLabel')} value={extra} onChangeText={setExtra} keyboardType="decimal-pad" placeholder="500" />
          {effect?.faster ? (
            <AppText accessibilityLiveRegion="polite">
              {effect.monthsSaved === null
                ? t('debts.extraEnds', { month: monthAfter(effect.faster.months) })
                : effect.monthsSaved > 0
                  ? t('debts.extraEffect', {
                      count: effect.monthsSaved,
                      month: monthAfter(effect.faster.months),
                      interest: money(effect.interestSavedMinor ?? 0, c),
                    })
                  : t('debts.extraSmall')}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {debt.remainingMinor > 0 ? (
        <View style={card}>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('debts.record')}
          </AppText>
          <TextField
            label={t('transactions.amount')}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            error={invalid ? t('transactions.errors.amount') : undefined}
          />
          {accountOptions.length > 1 ? (
            <ChipSelect label={t('debts.fromAccount')} options={accountOptions} value={accountId} onChange={setAccountId} />
          ) : null}
          <AppText variant="caption" color="textMuted">
            {debt.kind === 'credit_card' ? t('debts.cardHint') : t('debts.accountHint')}
          </AppText>
          {pay.error ? (
            <AppText color="danger" accessibilityRole="alert">
              {errorMessage(pay.error)}
            </AppText>
          ) : null}
          <Button label={t('debts.pay')} loading={pay.isPending} onPress={submit} />
        </View>
      ) : null}

      <AppText variant="subtitle" accessibilityRole="header">
        {t('debts.history')}
      </AppText>
      {payments.length === 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('debts.noPayments')}
        </AppText>
      ) : (
        payments.map((p) => (
          <ListRow
            key={p.id}
            icon="checkmark-circle"
            iconColor="success"
            title={money(p.amountMinor, c)}
            subtitle={[shortDate(p.occurredAt), p.transactionId ? t('debts.withExpense') : null].filter(Boolean).join(' · ')}
            onPress={async () => {
              if (await confirmAsync(t('debts.undoConfirm'), t('debts.undo'), t('common.cancel'))) undo.mutate(p.id);
            }}
          />
        ))
      )}
      <Button
        variant="ghost"
        label={t('common.edit')}
        onPress={() => router.push({ pathname: '/plan/[kind]/[id]', params: { kind: 'debts', id } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(5), gap: spacing(2) },
});
