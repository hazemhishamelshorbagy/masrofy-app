import { budgetInputFromDraft, draftFromBudget } from '../budget-form';

describe('budget form', () => {
  it('turns typed amounts into limits; empty means no limit', () => {
    const result = budgetInputFromDraft({
      total: '10000',
      notify80: true,
      notifyExceed: false,
      categories: { food: '٢٥٠٠', transport: '', fun: '  ' },
    });
    expect(result.input).toEqual({
      totalLimitMinor: 1_000_000,
      notify80: true,
      notifyExceed: false,
      categoryLimits: [{ categoryId: 'food', limitMinor: 250_000 }],
    });
  });

  it('reports fields that are not amounts', () => {
    const result = budgetInputFromDraft({ total: 'abc', notify80: true, notifyExceed: true, categories: { food: '0' } });
    expect(result.input).toBeUndefined();
    expect(result.invalid).toEqual(['total', 'food']);
  });

  it('starts from the saved budget', () => {
    const draft = draftFromBudget({
      month: '2027-01',
      inherited: false,
      isEmpty: false,
      notify80: false,
      notifyExceed: true,
      totalSpentMinor: 0,
      total: { limitMinor: 1_000_000, spentMinor: 0, percent: 0, status: 'ok' },
      categories: [{ categoryId: 'food', limitMinor: 250_000, spentMinor: 0, percent: 0, status: 'ok' }],
    });
    expect(draft).toEqual({ total: '10000.00', notify80: false, notifyExceed: true, categories: { food: '2500.00' } });
  });
});
