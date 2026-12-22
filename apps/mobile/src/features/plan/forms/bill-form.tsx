import { zodResolver } from '@hookform/resolvers/zod';
import { BILL_FREQUENCIES, type Bill, type BillInput, parseAmount } from '@masrofy/shared';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { useCategories } from '@/features/reference/api';
import { deviceLocale, useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';

import type { BillTemplate } from '../api';
import { FormChips, FormSwitch, FormText } from '../form-fields';
import { parseDay } from '../parse';
import { PlanFormShell } from './plan-form-shell';

const schema = z
  .object({
    name: z.string().trim().min(1).max(60),
    provider: z.string().max(60),
    categoryId: z.string().min(1),
    amount: z.string(),
    frequency: z.enum(BILL_FREQUENCIES),
    dueDay: z.string(),
    /** '' = not set; '1'…'12' for bills not paid every month. */
    dueMonth: z.string(),
    isPrepaid: z.boolean(),
    isActive: z.boolean(),
  })
  .refine((v) => parseAmount(v.amount, 'EGP') !== null, { path: ['amount'] })
  .refine((v) => parseDay(v.dueDay) !== null, { path: ['dueDay'] });
type Values = z.infer<typeof schema>;

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** 9 → "Sep" in the device language. */
const monthName = (m: number) =>
  new Intl.DateTimeFormat(deviceLocale, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2027, m - 1, 15)));

type Props = {
  item?: Bill;
  /** Pre-fill from an Egyptian bill template (rent, electricity…). */
  template?: BillTemplate;
  saving: boolean;
  error?: string;
  onSubmit: (input: BillInput) => void;
  onDelete?: () => void;
};

export function BillForm({ item, template, saving, error, onSubmit, onDelete }: Props) {
  const { t } = useTranslation();
  const { data: categories = [] } = useCategories();
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? template?.name ?? '',
      provider: item?.provider ?? '',
      categoryId: item?.categoryId ?? template?.categoryId ?? 'utilities',
      amount: item ? minorToInput(item.amountMinor, 2) : '',
      frequency: item?.frequency ?? template?.frequency ?? 'monthly',
      dueDay: item ? String(item.dueDay) : '1',
      dueMonth: item?.dueMonth ? String(item.dueMonth) : '',
      isPrepaid: item?.isPrepaid ?? template?.isPrepaid ?? false,
      isActive: item?.isActive ?? true,
    },
  });
  const errors = formState.errors;
  const frequency = useWatch({ control, name: 'frequency' });

  const submit = handleSubmit((v) =>
    onSubmit({
      name: v.name,
      templateId: item?.templateId ?? template?.id ?? null,
      provider: v.provider.trim() || undefined,
      categoryId: v.categoryId,
      amountMinor: parseAmount(v.amount, 'EGP') ?? 0,
      frequency: v.frequency,
      dueDay: parseDay(v.dueDay) ?? 1,
      dueMonth: v.frequency !== 'monthly' && v.dueMonth ? Number(v.dueMonth) : null,
      isPrepaid: v.isPrepaid,
      isActive: v.isActive,
    }),
  );

  return (
    <PlanFormShell saving={saving} error={error} onSubmit={submit} onDelete={onDelete}>
      <FormText control={control} name="name" label={t('plan.name')} error={errors.name && t('auth.errors.required')} />
      <FormText
        control={control}
        name="amount"
        label={t('plan.bill.perPayment')}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.amount && t('transactions.errors.amount')}
      />
      <FormChips
        control={control}
        name="frequency"
        label={t('plan.type')}
        options={BILL_FREQUENCIES.map((value) => ({ value, label: t(`plan.bill.frequencies.${value}`) }))}
      />
      <FormText
        control={control}
        name="dueDay"
        label={t('plan.dayOfMonth')}
        keyboardType="number-pad"
        error={errors.dueDay && t('plan.invalidDay')}
      />
      {frequency !== 'monthly' ? (
        <FormChips
          control={control}
          name="dueMonth"
          label={t('plan.bill.dueMonth')}
          options={MONTHS.map((m) => ({ value: String(m), label: monthName(m) }))}
        />
      ) : null}
      <FormChips
        control={control}
        name="categoryId"
        label={t('plan.bill.category')}
        options={[...categories.filter((c) => c.kind === 'bill'), ...categories.filter((c) => c.kind === 'expense')].map(
          (c) => ({ value: c.id, label: c.name }),
        )}
      />
      <FormText control={control} name="provider" label={t('common.optional', { label: t('plan.bill.provider') })} />
      <FormSwitch control={control} name="isPrepaid" label={t('plan.bill.prepaid')} hint={t('plan.bill.prepaidHint')} />
      {item ? <FormSwitch control={control} name="isActive" label={t('plan.bill.active')} /> : null}
    </PlanFormShell>
  );
}
