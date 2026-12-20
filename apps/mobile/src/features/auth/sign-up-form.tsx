import { zodResolver } from '@hookform/resolvers/zod';
import { type RegisterInput, registerSchema } from '@masrofy/shared';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

import { signUp } from './api';
import { useAuthErrorMessage } from './use-auth-error';

export function SignUpForm() {
  const { t } = useTranslation();
  const errorMessage = useAuthErrorMessage();
  const { control, handleSubmit, formState } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const mutation = useMutation({ mutationFn: signUp });
  const { errors } = formState;

  return (
    <View style={styles.form}>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label={t('auth.name')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoComplete="name"
            textContentType="name"
            error={errors.name ? t('auth.errors.required') : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t('auth.email')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            error={errors.email ? t('auth.errors.invalidEmail') : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label={t('auth.password')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            hint={t('auth.passwordHint')}
            error={errors.password ? t('auth.errors.weakPassword') : undefined}
          />
        )}
      />
      {mutation.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(mutation.error)}
        </AppText>
      ) : null}
      <Button
        label={t('auth.signUp')}
        loading={mutation.isPending}
        onPress={handleSubmit((values) => mutation.mutate(values))}
      />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing(4) } });
