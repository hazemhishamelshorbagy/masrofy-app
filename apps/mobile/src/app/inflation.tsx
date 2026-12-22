import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useUpdateMe } from '@/features/plan/api';
import { bpsToInput, parsePercent } from '@/features/plan/parse';
import { useAuthStore } from '@/store/auth-store';
import { useTranslation } from '@/i18n';

/** The yearly inflation rate the app uses to show what goals will really cost. The user enters it. */
export default function InflationScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const update = useUpdateMe();
  const [rate, setRate] = useState(() => bpsToInput(user?.inflationRateBps));
  const [invalid, setInvalid] = useState(false);

  const save = () => {
    const bps = parsePercent(rate, 200);
    setInvalid(bps === undefined);
    if (bps === undefined) return;
    update.mutate({ inflationRateBps: bps }, { onSuccess: () => router.back() });
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText color="textMuted">{t('inflation.explain')}</AppText>
      <TextField
        label={t('inflation.rate')}
        hint={t('inflation.rateHint')}
        value={rate}
        onChangeText={setRate}
        keyboardType="decimal-pad"
        placeholder="13"
        error={invalid ? t('plan.debt.invalidInterest') : undefined}
      />
      <Button label={t('common.save')} loading={update.isPending} onPress={save} />
      {user?.inflationRateBps !== null ? (
        <Button variant="ghost" label={t('inflation.turnOff')} onPress={() => update.mutate({ inflationRateBps: null }, { onSuccess: () => router.back() })} />
      ) : null}
    </Screen>
  );
}
