import { matchMerchants, transactionsQuery } from '../api';

describe('transaction list helpers', () => {
  it('builds the query from the filters that are set', () => {
    expect(transactionsQuery({}, null)).toBe('?limit=30');
    expect(transactionsQuery({ q: ' seoudi ', type: 'expense' }, 'abc')).toBe('?limit=30&q=seoudi&type=expense&cursor=abc');
    expect(transactionsQuery({ q: '   ' }, null)).toBe('?limit=30');
  });

  it('suggests known merchants, word starts first', () => {
    const all = [
      { merchant: 'Carrefour Maadi', categoryId: 'food' },
      { merchant: 'Seoudi Market', categoryId: 'food' },
      { merchant: 'Koshary El Tahrir', categoryId: 'eating_out' },
    ];
    expect(matchMerchants(all, 'ma').map((m) => m.merchant)).toEqual(['Carrefour Maadi', 'Seoudi Market']);
    expect(matchMerchants(all, 'tah').map((m) => m.merchant)).toEqual(['Koshary El Tahrir']);
    expect(matchMerchants(all, '')).toEqual([]);
    expect(matchMerchants(all, 'seoudi market')).toEqual([]); // already typed in full
  });
});
