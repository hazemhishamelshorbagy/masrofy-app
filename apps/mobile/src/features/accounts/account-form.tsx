import { zodResolver } from '@hookform/resolvers/zod';
import {
  type Account,
  ACCOUNT_TYPES,
  type AccountType,
  CURRENCY_CODES,
  type CurrencyCode,
  DEFAULT_CURRENCY,
  minorDigits,
  parseAmount,
} from '@masrofy/shared';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { TextField } from '@/components/text-field';
import { useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';
import { spacing } from '@/theme';

const formSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    type: z.enum(ACCOUNT_TYPES),
    currency: z.enum(CURRENCY_CODES as [CurrencyCode, ...CurrencyCode[]]),
    provider: z.string().max(60),
    balance: z.string(),
  })
  .refine((v) => v.balance.trim() === '' || parseAmount(v.balance, v.currency) !== null, { path: ['balance'] });
type FormValues = z.infer<typeof formSchema>;

export type AccountFormOutput = {
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  provider?: string;
  openingBalanceMinor: number;
};

type Props = {
  account?: Account;
  saving: boolean;
  error?: string;
  onSubmit: (values: AccountFormOutput) => void;
};

/** Add or edit an account. For a credit card the user types the debt; we store it as negative. */
export function AccountForm({ account, saving, error, onSubmit }: Props) {
  const { t } = useTranslation();
  const currency = (account?.currency ?? DEFAULT_CURRENCY) as CurrencyCode;
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: account?.name ?? '',
      type: account?.type ?? 'bank',
      currency,
      provider: account?.provider ?? '',
      balance: account?.openingBalanceMinor ? minorToInput(account.openingBalanceMinor, minorDigits(currency)) : '',
    },
  });
  const type = useWatch({ control, name: 'type' });

  const submit = handleSubmit((v) => {
    const amount = v.balance.trim() === '' ? 0 : (parseAmount(v.balance, v.currency) ?? 0);
    onSubmit({
      name: v.name,
      type: v.type,
      currency: v.currency,
      provider: v.provider.trim() || undefined,
      openingBalanceMinor: v.type === 'card' ? -amount : amount,
    });
  });

  return (
    <View style={styles.form}>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label={t('accounts.name')}
            placeholder={t('accounts.namePlaceholder')}
            value={field.value}
            onChangeText={field.onChange}
            error={formState.errors.name ? t('auth.errors.required') : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <ChipSelect
            label={t('accounts.type')}
            options={ACCOUNT_TYPES.map((value) => ({ value, label: t(`accounts.types.${value}`) }))}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      {account ? null : (
        <Controller
          control={control}
          name="currency"
          render={({ field }) => (
            <ChipSelect
              label={t('accounts.currency')}
              options={CURRENCY_CODES.map((value) => ({ value, label: value }))}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      )}
      <Controller
        control={control}
        name="provider"
        render={({ field }) => (
          <TextField
            label={t('common.optional', { label: t('accounts.provider') })}
            value={field.value}
            onChangeText={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="balance"
        render={({ field }) => (
          <TextField
            label={type === 'card' ? t('accounts.currentDebt') : t('accounts.openingBalance')}
            value={field.value}
            onChangeText={field.onChange}
            keyboardType="decimal-pad"
            placeholder="0"
            error={formState.errors.balance ? t('transactions.errors.amount') : undefined}
          />
        )}
      />
      {error ? (
        <AppText color="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={saving} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing(4) } });
