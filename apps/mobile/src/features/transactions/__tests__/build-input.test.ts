import { buildTransactionInput, type DraftValues } from '../build-input';

const base: DraftValues = {
  kind: 'expense',
  amount: '150',
  accountId: 'cash',
  toAmount: '',
  categoryId: 'food',
  merchant: ' Seoudi ',
  note: '',
  rate: '',
  occurredAt: '2026-12-21T12:00:00+02:00',
  paidFrom: '',
};
const egp = { accountCurrency: 'EGP' as const, baseCurrency: 'EGP' as const };

describe('buildTransactionInput', () => {
  it('builds an expense in piasters and trims text', () => {
    expect(buildTransactionInput(base, egp).input).toEqual({
      type: 'expense',
      accountId: 'cash',
      amountMinor: 15000,
      categoryId: 'food',
      merchant: 'Seoudi',
      occurredAt: base.occurredAt,
      note: undefined,
    });
  });

  it('marks an expense paid from savings, but never an income', () => {
    expect(buildTransactionInput({ ...base, paidFrom: 'fund:f1' }, egp).input).toMatchObject({ paidFrom: { kind: 'fund', id: 'f1' } });
    const income = buildTransactionInput({ ...base, kind: 'income', categoryId: 'salary', paidFrom: 'goal:g1' }, egp).input;
    expect(income && 'paidFrom' in income).toBe(false);
  });

  it('accepts Arabic digits', () => {
    expect(buildTransactionInput({ ...base, amount: '١٥٠٫٥' }, egp).input?.amountMinor).toBe(15050);
  });

  it('reports missing fields', () => {
    const { errors } = buildTransactionInput({ ...base, amount: '0', categoryId: undefined }, egp);
    expect(errors).toEqual({ amount: 'transactions.errors.amount', categoryId: 'transactions.errors.pickCategory' });
  });

  it('needs a rate for a foreign-currency account', () => {
    const usd = { accountCurrency: 'USD' as const, baseCurrency: 'EGP' as const };
    expect(buildTransactionInput(base, usd).errors).toEqual({ rate: 'transactions.errors.rate' });
    expect(buildTransactionInput({ ...base, rate: '٥٠٫٢٥' }, usd).input).toMatchObject({ fxRateToBase: '50.25' });
  });

  it('builds transfers, asking for the arriving amount only across currencies', () => {
    const t = { ...base, kind: 'transfer' as const, toAccountId: 'bank' };
    expect(buildTransactionInput(t, { ...egp, toAccountCurrency: 'EGP' }).input).toMatchObject({
      type: 'transfer',
      amountMinor: 15000,
    });
    expect(buildTransactionInput(t, { ...egp, toAccountCurrency: 'USD' }).errors).toEqual({
      toAmount: 'transactions.errors.amount',
    });
    expect(buildTransactionInput({ ...t, toAccountId: 'cash' }, { ...egp, toAccountCurrency: 'EGP' }).errors).toEqual({
      toAccountId: 'transactions.errors.SAME_ACCOUNT',
    });
  });

  it('builds refunds pointing at the original', () => {
    expect(buildTransactionInput({ ...base, kind: 'refund' }, { ...egp, refundOfId: 'orig' }).input).toMatchObject({
      type: 'refund',
      refundOfId: 'orig',
    });
  });
});
