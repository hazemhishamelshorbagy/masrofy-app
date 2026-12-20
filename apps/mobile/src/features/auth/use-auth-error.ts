import { ApiRequestError } from '@/lib/api-client';
import { useTranslation } from '@/i18n';

const KNOWN_CODES = ['INVALID_CREDENTIALS', 'EMAIL_TAKEN', 'TOO_MANY_REQUESTS'] as const;

/** Turns an API error into a friendly, translated message. */
export function useAuthErrorMessage() {
  const { t } = useTranslation();
  return (error: unknown): string | undefined => {
    if (!error) return undefined;
    if (error instanceof ApiRequestError) {
      if (error.code === 'NETWORK_ERROR') return t('common.networkError');
      const known = KNOWN_CODES.find((code) => code === error.code);
      if (known) return t(`auth.errors.${known}`);
    }
    return t('common.somethingWrong');
  };
}
