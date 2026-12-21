import type { Account, Transaction } from '@masrofy/shared';
import { router } from 'expo-router';

import { ListRow } from '@/components/list-row';
import type { Category } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { money, shortDate } from '@/lib/format';

type Props = { item: Transaction; accounts: Map<string, Account>; categories: Map<string, Category> };

/** One line in the transactions list. Spending is red with "−", money in is green with "+". */
export function TransactionRow({ item, accounts, categories }: Props) {
  const { t } = useTranslation();
  const account = accounts.get(item.accountId)?.name ?? '';
  const category = item.categoryId ? categories.get(item.categoryId)?.name : undefined;

  const title =
    item.type === 'transfer'
      ? t('transactions.transferTo', { account: accounts.get(item.toAccountId ?? '')?.name ?? '' })
      : (item.merchant ?? category ?? t(`transactions.types.${item.type}`));
  const sign = item.type === 'expense' ? '−' : item.type === 'transfer' ? '' : '+';
  const color = item.type === 'expense' ? 'danger' : item.type === 'transfer' ? 'text' : 'success';
  const icon = item.type === 'transfer' ? 'swap-horizontal' : item.type === 'expense' ? 'arrow-up' : 'arrow-down';

  return (
    <ListRow
      icon={icon}
      iconColor={color === 'text' ? 'textMuted' : color}
      title={title}
      subtitle={[
        item.type === 'refund' ? t('transactions.types.refund') : item.merchant ? category : undefined,
        account,
        shortDate(item.occurredAt),
      ]
        .filter(Boolean)
        .join(' · ')}
      value={`${sign}${money(item.amountMinor, item.currency)}`}
      valueColor={color}
      onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: item.id } })}
    />
  );
}
