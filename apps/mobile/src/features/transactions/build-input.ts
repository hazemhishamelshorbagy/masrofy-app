import { type CurrencyCode, parseAmount, parseRate, type TransactionInput } from '@masrofy/shared';

export type Kind = 'expense' | 'income' | 'transfer' | 'refund';

export type DraftValues = {
  kind: Kind;
  amount: string;
  accountId?: string;
  toAccountId?: string;
  toAmount: string;
  categoryId?: string;
  merchant: string;
  note: string;
  rate: string;
  occurredAt: string;
  /** "goal:<id>" / "fund:<id>" when the expense is paid from savings; '' when not. */
  paidFrom: string;
};

/** "fund:abc" → { kind: 'fund', id: 'abc' }. */
export function decodePaidFrom(value: string): { kind: 'goal' | 'fund'; id: string } | undefined {
  const [kind, id] = value.split(':');
  return (kind === 'goal' || kind === 'fund') && id ? { kind, id } : undefined;
}

type Context = {
  accountCurrency?: CurrencyCode;
  toAccountCurrency?: CurrencyCode;
  baseCurrency: CurrencyCode;
  refundOfId?: string;
};

export type DraftErrors = Partial<Record<'amount' | 'accountId' | 'toAccountId' | 'toAmount' | 'categoryId' | 'rate', string>>;

/**
 * Turn what the user typed into the API input, or say which fields are wrong.
 * Pure function: easy to test, no React inside. Error values are i18n keys.
 */
export function buildTransactionInput(
  v: DraftValues,
  ctx: Context,
): { input: TransactionInput; errors?: undefined } | { input?: undefined; errors: DraftErrors } {
  const errors: DraftErrors = {};
  if (!v.accountId || !ctx.accountCurrency) errors.accountId = 'transactions.errors.pickAccount';
  const amount = ctx.accountCurrency ? parseAmount(v.amount, ctx.accountCurrency) : null;
  if (amount === null) errors.amount = 'transactions.errors.amount';
  const note = v.note.trim() || undefined;

  if (v.kind === 'transfer') {
    if (!v.toAccountId || !ctx.toAccountCurrency || v.toAccountId === v.accountId) {
      errors.toAccountId = 'transactions.errors.SAME_ACCOUNT';
    }
    const needsToAmount = ctx.toAccountCurrency && ctx.toAccountCurrency !== ctx.accountCurrency;
    const toAmount = needsToAmount && ctx.toAccountCurrency ? parseAmount(v.toAmount, ctx.toAccountCurrency) : undefined;
    if (needsToAmount && toAmount === null) errors.toAmount = 'transactions.errors.amount';
    if (Object.keys(errors).length || amount === null || !v.accountId || !v.toAccountId) return { errors };
    return {
      input: {
        type: 'transfer',
        accountId: v.accountId,
        toAccountId: v.toAccountId,
        amountMinor: amount,
        ...(toAmount ? { toAmountMinor: toAmount } : {}),
        occurredAt: v.occurredAt,
        note,
      },
    };
  }

  if (v.kind === 'refund') {
    if (Object.keys(errors).length || amount === null || !v.accountId || !ctx.refundOfId) return { errors };
    return {
      input: { type: 'refund', accountId: v.accountId, amountMinor: amount, refundOfId: ctx.refundOfId, occurredAt: v.occurredAt, note },
    };
  }

  if (!v.categoryId) errors.categoryId = 'transactions.errors.pickCategory';
  const needsRate = ctx.accountCurrency && ctx.accountCurrency !== ctx.baseCurrency;
  const rate = needsRate ? parseRate(v.rate) : undefined;
  if (needsRate && !rate) errors.rate = 'transactions.errors.rate';
  if (Object.keys(errors).length || amount === null || !v.accountId || !v.categoryId) return { errors };
  return {
    input: {
      type: v.kind,
      accountId: v.accountId,
      amountMinor: amount,
      categoryId: v.categoryId,
      merchant: v.merchant.trim() || undefined,
      ...(rate ? { fxRateToBase: rate } : {}),
      ...(v.kind === 'expense' && decodePaidFrom(v.paidFrom) ? { paidFrom: decodePaidFrom(v.paidFrom) } : {}),
      occurredAt: v.occurredAt,
      note,
    },
  } as { input: TransactionInput };
}
