import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useTranslation } from '@/i18n';
import { config } from '@/lib/config';
import { useTheme } from '@/theme';

import { signInWithGoogle } from './api';

WebBrowser.maybeCompleteAuthSession();

/**
 * "Continue with Google". Render it only when isGoogleConfigured is true.
 * TODO(milestone 2): move to the native Google Sign-In SDK (needs a development build);
 * expo-auth-session's Google provider is deprecated.
 */
export function GoogleButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: config.google.webClientId,
    iosClientId: config.google.iosClientId,
    androidClientId: config.google.androidClientId,
  });
  const { mutate, isPending, isError, reset } = useMutation({ mutationFn: signInWithGoogle });

  const idToken = response?.type === 'success' ? response.params.id_token : undefined;
  const googleFailed = response?.type === 'error' || (response?.type === 'success' && !idToken);

  useEffect(() => {
    if (idToken) mutate(idToken);
  }, [idToken, mutate]);

  return (
    <>
      <Button
        variant="secondary"
        label={t('auth.continueWithGoogle')}
        icon={<Ionicons name="logo-google" size={20} color={colors.primary} />}
        disabled={!request}
        loading={isPending}
        onPress={() => {
          reset();
          void promptAsync();
        }}
      />
      {isError || googleFailed ? <AppText color="danger">{t('auth.errors.GOOGLE_FAILED')}</AppText> : null}
    </>
  );
}
