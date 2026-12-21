import { parseAmount } from '@masrofy/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { useTranslation } from '@/i18n';
import { minorToInput } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';
import { spacing } from '@/theme';

import { useUpdateMe } from './api';

/** "Daily floor": below this daily amount, goal savings pause for the cycle. Empty = no floor. */
export function FloorSetting() {
  const { t } = useTranslation();
  const current = useAuthStore((s) => s.user?.safeToSpendFloorMinor ?? null);
  const [text, setText] = useState(current ? minorToInput(current, 2) : '');
  const [invalid, setInvalid] = useState(false);
  const update = useUpdateMe();

  const save = () => {
    const value = text.trim() === '' ? null : parseAmount(text, 'EGP');
    if (text.trim() !== '' && value === null) return setInvalid(true);
    setInvalid(false);
    update.mutate({ safeToSpendFloorMinor: value });
  };

  return (
    <View style={styles.box}>
      <TextField
        label={t('plan.floorTitle')}
        hint={t('plan.floorHint')}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setInvalid(false);
        }}
        keyboardType="decimal-pad"
        placeholder="150"
        error={invalid ? t('transactions.errors.amount') : undefined}
      />
      <Button variant="secondary" label={t('common.save')} loading={update.isPending} onPress={save} />
      {update.isSuccess ? (
        <AppText variant="caption" color="success">
          {t('plan.floorSaved')}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: spacing(2) } });
