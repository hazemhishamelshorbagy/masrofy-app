import type { Plan } from '@masrofy/shared';

import { suggestedEmergencyFund } from '../goals-step';

const empty: Plan = { incomes: [], bills: [], debts: [], gameyas: [], goals: [], sinkingFunds: [] };
const bill = (amountMinor: number, frequency: Plan['bills'][number]['frequency'], isActive = true) => ({
  id: `${amountMinor}-${frequency}`,
  name: 'b',
  templateId: null,
  provider: null,
  categoryId: 'housing',
  amountMinor,
  frequency,
  dueDay: 1,
  dueMonth: null,
  isPrepaid: false,
  isActive,
});

describe('suggested emergency fund', () => {
  it('is 3 months of bills + installments, rounded up to the next 1,000 EGP', () => {
    const plan: Plan = {
      ...empty,
      bills: [bill(800_000, 'monthly'), bill(1_200_000, 'yearly'), bill(999_900, 'monthly', false)],
      debts: [
        { id: 'd', name: 'valU', lender: null, kind: 'bnpl', instalmentMinor: 250_000, remainingMinor: 1_000_000, dueDay: 20, endDate: null, interestRateBps: null },
        { id: 'e', name: 'done', lender: null, kind: 'loan', instalmentMinor: 500_000, remainingMinor: 0, dueDay: 5, endDate: null, interestRateBps: null },
      ],
    };
    // (8,000 + 1,000 + 2,500) × 3 = 34,500 → 35,000 EGP
    expect(suggestedEmergencyFund(plan)).toBe(3_500_000);
  });

  it('is 0 with an empty plan', () => {
    expect(suggestedEmergencyFund(empty)).toBe(0);
  });
});
