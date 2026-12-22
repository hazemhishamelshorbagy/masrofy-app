import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useDeleteAccount, useExport } from '@/features/my-data/api';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';
import { useAuthStore } from '@/store/auth-store';
import { radius, spacing, useTheme } from '@/theme';

/** Take a copy of everything, or delete the account for good. */
export default function MyDataScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const exporter = useExport();
  const remove = useDeleteAccount();
  const errorMessage = useMoneyErrorMessage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const hasPassword = user?.hasPassword ?? true;
  const ready = email.trim().toLowerCase() === user?.email.toLowerCase() && (!hasPassword || password.length > 0);

  const deleteAccount = async () => {
    if (!(await confirmAsync(t('myData.delete.confirm'), t('myData.delete.action'), t('common.cancel')))) return;
    remove.mutate({ email, ...(hasPassword ? { password } : {}) });
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText variant="subtitle">{t('myData.export.title')}</AppText>
      <AppText color="textMuted">{t('myData.export.intro')}</AppText>
      <Button
        label={t('myData.export.csv')}
        variant="secondary"
        loading={exporter.isPending && exporter.variables === 'csv'}
        onPress={() => exporter.mutate('csv')}
      />
      <Button
        label={t('myData.export.json')}
        variant="secondary"
        loading={exporter.isPending && exporter.variables === 'json'}
        onPress={() => exporter.mutate('json')}
      />
      {exporter.isSuccess ? <AppText color="success">{t('myData.export.done')}</AppText> : null}
      {exporter.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(exporter.error)}
        </AppText>
      ) : null}
      <AppText variant="caption" color="textMuted">
        {t('myData.export.privacy')}
      </AppText>

      <View style={[styles.danger, { borderColor: colors.danger, backgroundColor: colors.surface }]}>
        <AppText variant="subtitle" color="danger">
          {t('myData.delete.title')}
        </AppText>
        <AppText color="textMuted">{t('myData.delete.intro')}</AppText>
        <TextField
          label={t('myData.delete.email', { email: user?.email ?? '' })}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="off"
        />
        {hasPassword ? (
          <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
        ) : null}
        {remove.error ? (
          <AppText color="danger" accessibilityRole="alert">
            {errorMessage(remove.error)}
          </AppText>
        ) : null}
        <Button label={t('myData.delete.action')} disabled={!ready} loading={remove.isPending} onPress={deleteAccount} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  danger: { borderWidth: 1, borderRadius: radius.card, padding: spacing(4), gap: spacing(3), marginTop: spacing(4) },
});
