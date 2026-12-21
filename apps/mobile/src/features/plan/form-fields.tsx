import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';
import type { TextInputProps } from 'react-native';

import { ChipSelect } from '@/components/chip-select';
import { TextField } from '@/components/text-field';
import { ToggleRow } from '@/components/toggle-row';

/** React Hook Form wrappers, so each plan form is a short list of fields. */

type TextProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  error?: string;
  hint?: string;
} & Pick<TextInputProps, 'keyboardType' | 'placeholder' | 'autoCapitalize'>;

export function FormText<T extends FieldValues>({ control, name, ...rest }: TextProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TextField value={String(field.value ?? '')} onChangeText={field.onChange} onBlur={field.onBlur} {...rest} />
      )}
    />
  );
}

type ChipsProps<T extends FieldValues, V extends string> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  options: { value: V; label: string }[];
};

export function FormChips<T extends FieldValues, V extends string>({ control, name, label, options }: ChipsProps<T, V>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <ChipSelect<V> label={label} options={options} value={field.value as V} onChange={field.onChange} />
      )}
    />
  );
}

type SwitchProps<T extends FieldValues> = { control: Control<T>; name: FieldPath<T>; label: string; hint?: string };

export function FormSwitch<T extends FieldValues>({ control, name, label, hint }: SwitchProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <ToggleRow label={label} hint={hint} value={Boolean(field.value)} onChange={field.onChange} />
      )}
    />
  );
}
