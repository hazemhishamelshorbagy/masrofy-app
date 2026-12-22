import { zodResolver } from '@hookform/resolvers/zod';
import { parseAmount, SINKING_PRESETS, type SinkingFund, type SinkingFundInput } from '@masrofy/shared';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';

import { FormChips, FormSwitch, FormText } from '../form-fields';
import { parseDateInput } from '../parse';
import { PlanFormShell } from './plan-form-shell';

const schema = z
  .object({
    preset: z.enum(SINKING_PRESETS),
    name: z.string().max(60),
    amount: z.string(),
    dueDate: z.string(),
    repeatsYearly: z.boolean(),
    isActive: z.boolean(),
  })
  .refine((v) => parseAmount(v.amount, 'EGP') !== null, { path: ['amount'] })
  .refine((v) => parseDateInput(v.dueDate) !== null, { path: ['dueDate'] });
type Values = z.infer<typeof schema>;

type Props = {
  item?: SinkingFund;
  saving: boolean;
  error?: string;
  onSubmit: (input: SinkingFundInput) => void;
  onDelete?: () => void;
};

/** A big cost on a known date (Ramadan, Eid, summer, car license): the app saves for it monthly. */
export function SinkingFundForm({ item, saving, error, onSubmit, onDelete }: Props) {
  const { t } = useTranslation();
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      preset: item?.preset ?? 'ramadan',
      name: item?.name ?? '',
      amount: item ? minorToInput(item.amountMinor, 2) : '',
      dueDate: item?.dueDate ?? '',
      repeatsYearly: item?.repeatsYearly ?? true,
      isActive: item?.isActive ?? true,
    },
  });
  const errors = formState.errors;

  const submit = handleSubmit((v) =>
    onSubmit({
      preset: v.preset,
      // No name typed: use the kind ("Ramadan").
      name: v.name.trim() || t(`plan.fund.presets.${v.preset}`),
      amountMinor: parseAmount(v.amount, 'EGP') ?? 0,
      dueDate: parseDateInput(v.dueDate) ?? '',
      repeatsYearly: v.repeatsYearly,
      isActive: v.isActive,
    }),
  );

  return (
    <PlanFormShell saving={saving} error={error} onSubmit={submit} onDelete={onDelete}>
      <FormChips
        control={control}
        name="preset"
        label={t('plan.fund.what')}
        options={SINKING_PRESETS.map((value) => ({ value, label: t(`plan.fund.presets.${value}`) }))}
      />
      <FormText control={control} name="name" label={t('common.optional', { label: t('plan.name') })} />
      <FormText
        control={control}
        name="amount"
        label={t('plan.fund.amount')}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.amount && t('transactions.errors.amount')}
      />
      <FormText
        control={control}
        name="dueDate"
        label={t('plan.fund.dueDate')}
        placeholder="2027-03-20"
        error={errors.dueDate && t('plan.invalidDate')}
      />
      <FormSwitch control={control} name="repeatsYearly" label={t('plan.fund.repeats')} hint={t('plan.fund.repeatsHint')} />
      {item ? <FormSwitch control={control} name="isActive" label={t('plan.bill.active')} /> : null}
    </PlanFormShell>
  );
}
