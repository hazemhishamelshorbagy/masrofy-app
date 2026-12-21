import { zodResolver } from '@hookform/resolvers/zod';
import {
  CURRENCY_CODES,
  type CurrencyCode,
  INCOME_TYPES,
  type IncomeSource,
  type IncomeSourceInput,
  minorDigits,
  parseAmount,
} from '@masrofy/shared';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';

import { FormChips, FormSwitch, FormText } from '../form-fields';
import { parseDay } from '../parse';
import { PlanFormShell } from './plan-form-shell';

const schema = z
  .object({
    name: z.string().trim().min(1).max(60),
    type: z.enum(INCOME_TYPES),
    amount: z.string(),
    currency: z.enum(CURRENCY_CODES as [CurrencyCode, ...CurrencyCode[]]),
    hasPayDay: z.boolean(),
    payDay: z.string(),
    isVariable: z.boolean(),
    paidEarlyOnWeekend: z.boolean(),
  })
  .refine((v) => parseAmount(v.amount, v.currency) !== null, { path: ['amount'] })
  .refine((v) => !v.hasPayDay || parseDay(v.payDay) !== null, { path: ['payDay'] });
type Values = z.infer<typeof schema>;

type Props = {
  item?: IncomeSource;
  saving: boolean;
  error?: string;
  onSubmit: (input: IncomeSourceInput) => void;
  onDelete?: () => void;
};

export function IncomeForm({ item, saving, error, onSubmit, onDelete }: Props) {
  const { t } = useTranslation();
  const currency = (item?.currency ?? 'EGP') as CurrencyCode;
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? '',
      type: item?.type ?? 'salary',
      amount: item ? minorToInput(item.amountMinor, minorDigits(currency)) : '',
      currency,
      hasPayDay: item ? item.payDay !== null : true,
      payDay: item?.payDay ? String(item.payDay) : '',
      isVariable: item?.isVariable ?? false,
      paidEarlyOnWeekend: item?.paidEarlyOnWeekend ?? false,
    },
  });
  const hasPayDay = useWatch({ control, name: 'hasPayDay' });
  const errors = formState.errors;

  const submit = handleSubmit((v) =>
    onSubmit({
      name: v.name,
      type: v.type,
      amountMinor: parseAmount(v.amount, v.currency) ?? 0,
      currency: v.currency,
      payDay: v.hasPayDay ? parseDay(v.payDay) : null,
      isVariable: v.isVariable,
      paidEarlyOnWeekend: v.hasPayDay && v.paidEarlyOnWeekend,
    }),
  );

  return (
    <PlanFormShell saving={saving} error={error} onSubmit={submit} onDelete={onDelete}>
      <FormText control={control} name="name" label={t('plan.name')} error={errors.name && t('auth.errors.required')} />
      <FormChips
        control={control}
        name="type"
        label={t('plan.type')}
        options={INCOME_TYPES.map((value) => ({ value, label: t(`plan.income.types.${value}`) }))}
      />
      <FormText
        control={control}
        name="amount"
        label={t('plan.monthlyAmount')}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.amount && t('transactions.errors.amount')}
      />
      <FormChips
        control={control}
        name="currency"
        label={t('plan.currency')}
        options={CURRENCY_CODES.map((value) => ({ value, label: value }))}
      />
      <FormSwitch control={control} name="isVariable" label={t('plan.income.variable')} hint={t('plan.income.variableHint')} />
      <FormSwitch control={control} name="hasPayDay" label={t('plan.income.hasPayDay')} />
      {hasPayDay ? (
        <>
          <FormText
            control={control}
            name="payDay"
            label={t('plan.dayOfMonth')}
            keyboardType="number-pad"
            placeholder="25"
            error={errors.payDay && t('plan.invalidDay')}
          />
          <FormSwitch
            control={control}
            name="paidEarlyOnWeekend"
            label={t('plan.income.paidEarly')}
            hint={t('plan.income.paidEarlyHint')}
          />
        </>
      ) : null}
    </PlanFormShell>
  );
}
