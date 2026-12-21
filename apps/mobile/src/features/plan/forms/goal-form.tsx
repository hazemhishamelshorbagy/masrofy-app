import { zodResolver } from '@hookform/resolvers/zod';
import { GOAL_TYPES, type Goal, type GoalInput, type GoalType, parseAmount } from '@masrofy/shared';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';

import { FormChips, FormSwitch, FormText } from '../form-fields';
import { parseDateInput } from '../parse';
import { PlanFormShell } from './plan-form-shell';

const schema = z
  .object({
    type: z.enum(GOAL_TYPES),
    name: z.string().trim().min(1).max(60),
    target: z.string(),
    targetDate: z.string(),
    autoSave: z.string(),
    isActive: z.boolean(),
  })
  .refine((v) => parseAmount(v.target, 'EGP') !== null, { path: ['target'] })
  .refine((v) => v.autoSave.trim() === '' || parseAmount(v.autoSave, 'EGP') !== null, { path: ['autoSave'] })
  .refine((v) => v.targetDate.trim() === '' || parseDateInput(v.targetDate) !== null, { path: ['targetDate'] });
type Values = z.infer<typeof schema>;

type Props = {
  item?: Goal;
  /** Pre-fill a new goal (e.g. the suggested emergency fund). */
  preset?: { type: GoalType; targetMinor?: number };
  saving: boolean;
  error?: string;
  onSubmit: (input: GoalInput) => void;
  onDelete?: () => void;
};

export function GoalForm({ item, preset, saving, error, onSubmit, onDelete }: Props) {
  const { t } = useTranslation();
  const type = item?.type ?? preset?.type ?? 'other';
  const target = item?.targetMinor ?? preset?.targetMinor;
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      type,
      name: item?.name ?? (preset ? t(`plan.goal.types.${type}`) : ''),
      target: target ? minorToInput(target, 2) : '',
      targetDate: item?.targetDate ?? '',
      autoSave: item?.autoSaveMinor ? minorToInput(item.autoSaveMinor, 2) : '',
      isActive: item?.isActive ?? true,
    },
  });
  const errors = formState.errors;

  const submit = handleSubmit((v) =>
    onSubmit({
      type: v.type,
      name: v.name,
      targetMinor: parseAmount(v.target, 'EGP') ?? 0,
      targetDate: v.targetDate.trim() === '' ? null : parseDateInput(v.targetDate),
      autoSaveMinor: v.autoSave.trim() === '' ? null : parseAmount(v.autoSave, 'EGP'),
      isActive: v.isActive,
    }),
  );

  return (
    <PlanFormShell saving={saving} error={error} onSubmit={submit} onDelete={onDelete}>
      <FormChips
        control={control}
        name="type"
        label={t('plan.type')}
        options={GOAL_TYPES.map((value) => ({ value, label: t(`plan.goal.types.${value}`) }))}
      />
      <FormText control={control} name="name" label={t('plan.name')} error={errors.name && t('auth.errors.required')} />
      <FormText
        control={control}
        name="target"
        label={t('plan.goal.target')}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.target && t('transactions.errors.amount')}
      />
      <FormText
        control={control}
        name="autoSave"
        label={t('common.optional', { label: t('plan.goal.autoSave') })}
        keyboardType="decimal-pad"
        error={errors.autoSave && t('transactions.errors.amount')}
      />
      <FormText
        control={control}
        name="targetDate"
        label={t('common.optional', { label: t('plan.goal.targetDate') })}
        placeholder="2028-06-30"
        error={errors.targetDate && t('plan.invalidDate')}
      />
      {item ? <FormSwitch control={control} name="isActive" label={t('plan.goal.active')} /> : null}
    </PlanFormShell>
  );
}
