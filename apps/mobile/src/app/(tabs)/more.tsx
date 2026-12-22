import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { signOut } from '@/features/auth/api';
import { useTranslation } from '@/i18n';
import { config } from '@/lib/config';
import { useAuthStore } from '@/store/auth-store';

export default function MoreScreen() {
  const { t } = useTranslation();
  const email = useAuthStore((s) => s.user?.email ?? '');
  const logout = useMutation({ mutationFn: signOut });

  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('more.title')}
      </AppText>
      <AppText color="textMuted">{t('more.signedInAs', { email })}</AppText>
      <ListRow icon="calendar" title={t('more.plan')} onPress={() => router.push('/plan')} />
      <ListRow icon="wallet" title={t('more.accounts')} onPress={() => router.push('/accounts')} />
      <ListRow icon="speedometer" title={t('budgets.title')} onPress={() => router.push('/budgets')} />
      <ListRow icon="repeat" title={t('subscriptions.title')} onPress={() => router.push('/subscriptions')} />
      <ListRow icon="wallet" title={t('holdings.title')} subtitle={t('holdings.moreSubtitle')} onPress={() => router.push('/holdings')} />
      <ListRow icon="notifications" title={t('alerts.title')} subtitle={t('alerts.subtitle')} onPress={() => router.push('/alerts')} />
      <ListRow icon="options" title={t('invest.profileTitle')} subtitle={t('invest.profileSubtitle')} onPress={() => router.push('/invest/profile')} />
      <ListRow icon="moon" title={t('zakat.title')} subtitle={t('zakat.moreSubtitle')} onPress={() => router.push('/zakat')} />
      <ListRow icon="download" title={t('myData.title')} subtitle={t('myData.subtitle')} onPress={() => router.push('/my-data')} />
      <Button variant="secondary" label={t('auth.signOut')} loading={logout.isPending} onPress={() => logout.mutate()} />
      <AppText variant="caption" color="textMuted">
        {t('more.version', { version: config.version })}
      </AppText>
    </Screen>
  );
}
