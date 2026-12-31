import { ApiRequestError } from '@/lib/api-client';
import { useTranslation } from '@/i18n';

const KNOWN = [
  'REFUND_TOO_LARGE',
  'HAS_REFUNDS',
  'ACCOUNT_ARCHIVED',
  'SAME_ACCOUNT',
  'NOT_ENOUGH_SAVED',
  'PAYMENT_TOO_LARGE',
  'CARD_PAYMENT_IS_TRANSFER',
  'DEBT_PAYMENT',
  'INVALID_SAVINGS_POT',
  'ZAKAT_PAYMENT',
  'ZAKAT_ACCOUNT_CURRENCY',
  'HOLDING_MOVEMENT',
  'ACCOUNT_NOT_EGP',
  'HOLDING_SOLD',
  'PART_TOO_BIG',
  'SOLD_BEFORE_BOUGHT',
  'ALERT_ALREADY_REACHED',
  'TOO_MANY_ALERTS',
  'EMAIL_MISMATCH',
  'WRONG_PASSWORD',
  'TOO_MANY_REQUESTS',
] as const;

/** Friendly message for an error from the accounts/transactions API. */
export function useMoneyErrorMessage() {
  const { t } = useTranslation();
  return (error: unknown): string | undefined => {
    if (!error) return undefined;
    if (error instanceof ApiRequestError) {
      if (error.code === 'NETWORK_ERROR') return t('common.networkError');
      if (error.code === 'ACCOUNT_HAS_TRANSACTIONS') return t('accounts.hasTransactions');
      const known = KNOWN.find((c) => c === error.code);
      if (known) return t(`transactions.errors.${known}`);
      return error.message;
    }
    return t('common.somethingWrong');
  };
}
