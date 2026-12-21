import { zodResolver } from '@hookform/resolvers/zod';
import { diffMonths, type Gameya, type GameyaInput, parseAmount } from '@masrofy/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useTranslation } from '@/i18n';
import { localDayIso, minorToInput } from '@/lib/format';

import { FormText } from '../form-fields';
import { monthFrom, parseMonth, parseWhole } from '../parse';
import { PlanFormShell } from './plan-form-shell';

const schema = z
  .object({
    name: z.string().trim().min(1).max(60),
    members: z.string(),
    monthly: z.string(),
    startMonth: z.string(),
    myTurnMonth: z.string(),
  })
  .refine((v) => parseWhole(v.members, 2, 60) !== null, { path: ['members'] })
  .refine((v) => parseAmount(v.monthly, 'EGP') !== null, { path: ['monthly'] })
  .refine((v) => parseMonth(v.startMonth) !== null, { path: ['startMonth'] })
  .refine((v) => parseMonth(v.myTurnMonth) !== null, { path: ['myTurnMonth'] })
  .refine(
    (v) => {
      const start = parseMonth(v.startMonth);
      const turn = parseMonth(v.myTurnMonth);
      const members = parseWhole(v.members, 2, 60);
      if (!start || !turn || !members) return true; // the field checks above report these
      const offset = diffMonths(turn, start);
      return offset >= 0 && offset < members;
    },
    { path: ['myTurnMonth'], message: 'outside' },
  );
type Values = z.infer<typeof schema>;

type Props = {
  item?: Gameya;
  saving: boolean;
  error?: string;
  onSubmit: (input: GameyaInput) => void;
  onDelete?: () => void;
};

export function GameyaForm({ item, saving, error, onSubmit, onDelete }: Props) {
  const { t } = useTranslation();
  const [today] = useState(() => localDayIso(0).slice(0, 10));
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? '',
      members: item ? String(item.membersCount) : '10',
      monthly: item ? minorToInput(item.monthlyMinor, 2) : '',
      startMonth: item?.startMonth ?? monthFrom(today),
      myTurnMonth: item?.myTurnMonth ?? monthFrom(today),
    },
  });
  const errors = formState.errors;

  const submit = handleSubmit((v) =>
    onSubmit({
      name: v.name,
      membersCount: parseWhole(v.members, 2, 60) ?? 2,
      monthlyMinor: parseAmount(v.monthly, 'EGP') ?? 0,
      startMonth: parseMonth(v.startMonth) ?? '',
      myTurnMonth: parseMonth(v.myTurnMonth) ?? '',
    }),
  );
  const turnError = errors.myTurnMonth
    ? errors.myTurnMonth.message === 'outside'
      ? t('plan.gameya.turnOutside')
      : t('plan.invalidMonth')
    : undefined;

  return (
    <PlanFormShell saving={saving} error={error} onSubmit={submit} onDelete={onDelete}>
      <FormText control={control} name="name" label={t('plan.name')} error={errors.name && t('auth.errors.required')} />
      <FormText
        control={control}
        name="monthly"
        label={t('plan.gameya.monthly')}
        keyboardType="decimal-pad"
        placeholder="0"
        error={errors.monthly && t('transactions.errors.amount')}
      />
      <FormText
        control={control}
        name="members"
        label={t('plan.gameya.members')}
        keyboardType="number-pad"
        error={errors.members && t('auth.errors.required')}
      />
      <FormText
        control={control}
        name="startMonth"
        label={t('plan.gameya.startMonth')}
        placeholder="2027-01"
        error={errors.startMonth && t('plan.invalidMonth')}
      />
      <FormText control={control} name="myTurnMonth" label={t('plan.gameya.myTurn')} placeholder="2027-06" error={turnError} />
    </PlanFormShell>
  );
}
