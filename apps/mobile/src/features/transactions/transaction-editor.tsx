import type { CurrencyCode, Transaction } from '@masrofy/shared';
import { DEFAULT_CURRENCY } from '@masrofy/shared';
import { router } from 'expo-router';

import { QueryStatus } from '@/components/query-status';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/button';
import { useAccounts } from '@/features/accounts/api';
import { useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { showMessage } from '@/lib/confirm';
import { money } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';

import { useSaveTransaction } from './api';
import { TransactionForm } from './transaction-form';
import { useMoneyErrorMessage } from './use-money-error';

type Props = { existing?: Transaction; refundOf?: Transaction };

/** Loads what the form needs (accounts, categories) and saves. Used by add, edit and refund. */
export function TransactionEditor({ existing, refundOf }: Props) {
  const { t } = useTranslation();
  const accounts = useAccounts();
  const categories = useCategories();
  const save = useSaveTransaction(existing?.id);
  const errorMessage = useMoneyErrorMessage();
  const baseCurrency = (useAuthStore((s) => s.user?.baseCurrency) ?? DEFAULT_CURRENCY) as CurrencyCode;

  if (!accounts.data || !categories.data) return <QueryStatus queries={[accounts, categories]} />;
  if (accounts.data.length === 0) {
    return (
      <>
        <EmptyState icon="wallet-outline" title={t('transactions.errors.noAccounts')} message={t('accounts.empty')} />
        <Button label={t('accounts.add')} onPress={() => router.replace('/accounts/new')} />
      </>
    );
  }

  return (
    <TransactionForm
      accounts={accounts.data}
      categories={categories.data}
      baseCurrency={baseCurrency}
      existing={existing}
      refundOf={refundOf}
      saving={save.isPending}
      error={errorMessage(save.error)}
      onSubmit={(input) =>
        save.mutate(input, {
          onSuccess: async ({ alerts = [] }) => {
            // A new expense crossed 80% or 100% of a budget: say so once, then go back.
            if (alerts.length) {
              const lines = alerts.map((a) => {
                const name = a.categoryId
                  ? (categories.data?.find((c) => c.id === a.categoryId)?.name ?? a.categoryId)
                  : t('budgets.monthly');
                return t(a.level === 'over' ? 'budgets.alertOver' : 'budgets.alertWarning', {
                  name,
                  percent: a.percent,
                  limit: money(a.limitMinor, baseCurrency),
                });
              });
              await showMessage(t('budgets.alertTitle'), lines.join('\n'));
            }
            router.back();
          },
        })
      }
    />
  );
}
