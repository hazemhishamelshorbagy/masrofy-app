import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { AuthHeader } from '@/features/auth/auth-header';
import { GoogleButton } from '@/features/auth/google-button';
import { SignUpForm } from '@/features/auth/sign-up-form';
import { useTranslation } from '@/i18n';
import { isGoogleConfigured } from '@/lib/config';

export default function SignUpScreen() {
  const { t } = useTranslation();
  return (
    <Screen keyboard>
      <AuthHeader title={t('auth.createTitle')} subtitle={t('auth.createSubtitle')} />
      <SignUpForm />
      {isGoogleConfigured ? <GoogleButton /> : null}
      <Button variant="ghost" label={t('auth.goToSignIn')} onPress={() => router.replace('/sign-in')} />
    </Screen>
  );
}
