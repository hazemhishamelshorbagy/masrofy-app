import { zodResolver } from '@hookform/resolvers/zod';
import { DEBT_KINDS, type Debt, type DebtInput, parseAmount } from '@masrofy/shared';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';

import { FormChips, FormText } from '../form-fields';
import { bpsToInput, parseDateInput, parseDay, parsePercent } from '../parse';
import { PlanFormShell } from './plan-form-shell';

const schema = z
  .object({
    name: z.string().trim().min(1).max(60),
    lender: z.string().max(60),
    kind: z.enum(DEBT_KINDS),
    instalment: z.string(),
    remaining: z.string(),
    dueDay: z.string(),
    endDate: z.string(),
    interest: z.string(),
  })
  .refine((v) => parseAmount(v.instalment, 'EGP') !== null, { path: ['instalment'] })
  .refine((v) => v.remaining.trim() === '' || parseAmount(v.remaining, 'EGP') !== null, { path: ['remaining'] })
  .refine((v) => parseDay(v.dueDay) !== null, { path: ['dueDay'] })
  .refine((v) => v.endDate.trim() === '' || parseDateInput(v.endDate) !== null, { path: ['endDate'] })
  .refine((v) => parsePercent(v.interest) !== undefined, { path: ['interest'] });
type Values = z.infer<typeof schema>;

type Props = {
  item?: Debt;
  saving: boolean;
  error?: string;
  onSubmit: (input: DebtInput) => void;
  onDelete?: () => void;
};

export function DebtForm({ item, saving, error, onSubmit, onDelete }: Props) {
  const { t } = useTranslation();
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? '',
      lender: item?.lender ?? '',
      kind: item?.kind ?? 'installment',
      instalment: item ? minorToInput(item.instalmentMinor, 2) : '',
      remaining: item?.remainingMinor ? minorToInput(item.remainingMinor, 2) : '',
      dueDay: item ? String(item.dueDay) : '1',
      endDate: item?.endDate ?? '',
      interest: bpsToInput(item?.interestRateBps),
    },
  });
  const errors = formState.errors;

  const submit = handleSubmit((v) => {
    const instalmentMinor = parseAmount(v.instalment, 'EGP') ?? 0;
    onSubmit({
      name: v.name,
      lender: v.lender.trim() || undefined,
      kind: v.kind,
      instalmentMinor,
      // Unknown total: assume a year of payments so it keeps being reserved.
      remainingMinor: v.remaining.trim() === '' ? instalmentMinor * 12 : (parseAmount(v.remaining, 'EGP') ?? 0),
      dueDay: parseDay(v.dueDay) ?? 1,
      endDate: v.endDate.trim() === '' ? null : parseDateInput(v.endDate),
      interestRateBps: parsePercent(v.interest) ?? null,
    });
  });

  return (
    <PlanFormShell saving={saving} error={error} onSubmit={submit} onDelete={onDelete}>
      <FormText control={control} name="name" label={t('plan.name')} error={errors.name && t('auth.errors.required')} />
      <FormChips
        control={control}
        name="kind"
        label={t('plan.type')}
        options={DEBT_KINDS.map((value) => ({ value, label: t(`plan.debt.kinds.${value}`) }))}
      />
      <FormText
        control={control}
        name="instalment"
        label={t('plan.debt.instalment')}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.instalment && t('transactions.errors.amount')}
      />
      <FormText
        control={control}
        name="dueDay"
        label={t('plan.dayOfMonth')}
        keyboardType="number-pad"
        error={errors.dueDay && t('plan.invalidDay')}
      />
      <FormText
        control={control}
        name="remaining"
        label={t('common.optional', { label: t('plan.debt.remaining') })}
        keyboardType="decimal-pad"
        error={errors.remaining && t('transactions.errors.amount')}
      />
      <FormText
        control={control}
        name="interest"
        label={t('common.optional', { label: t('plan.debt.interest') })}
        hint={t('plan.debt.interestHint')}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.interest && t('plan.debt.invalidInterest')}
      />
      <FormText control={control} name="lender" label={t('common.optional', { label: t('plan.debt.lender') })} />
      <FormText
        control={control}
        name="endDate"
        label={t('common.optional', { label: t('plan.debt.endDate') })}
        placeholder="2027-12-31"
        error={errors.endDate && t('plan.invalidDate')}
      />
    </PlanFormShell>
  );
}
