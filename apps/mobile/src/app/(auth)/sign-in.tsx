import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { AuthHeader } from '@/features/auth/auth-header';
import { GoogleButton } from '@/features/auth/google-button';
import { SignInForm } from '@/features/auth/sign-in-form';
import { useTranslation } from '@/i18n';
import { isGoogleConfigured } from '@/lib/config';

export default function SignInScreen() {
  const { t } = useTranslation();
  return (
    <Screen keyboard>
      <AuthHeader title={t('auth.welcomeTitle')} subtitle={t('auth.welcomeSubtitle')} />
      <SignInForm />
      {isGoogleConfigured ? <GoogleButton /> : null}
      <Button variant="ghost" label={t('auth.goToSignUp')} onPress={() => router.replace('/sign-up')} />
    </Screen>
  );
}
