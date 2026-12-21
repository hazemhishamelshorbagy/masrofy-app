/** Default categories (user_id NULL). Ids are stable — code and translations refer to them. */
export type DefaultCategory = {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: 'expense' | 'bill' | 'income';
};

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  // Everyday spending
  { id: 'food', name: 'Food & groceries', icon: 'cart', color: '#16A34A', kind: 'expense' },
  { id: 'eating_out', name: 'Eating out & delivery', icon: 'restaurant', color: '#D97706', kind: 'expense' },
  { id: 'transport', name: 'Transport', icon: 'car', color: '#2563EB', kind: 'expense' },
  { id: 'shopping', name: 'Shopping & clothes', icon: 'bag', color: '#DB2777', kind: 'expense' },
  { id: 'health', name: 'Health & pharmacy', icon: 'medkit', color: '#DC2626', kind: 'expense' },
  { id: 'education', name: 'Education & courses', icon: 'school', color: '#7C3AED', kind: 'expense' },
  { id: 'entertainment', name: 'Entertainment & outings', icon: 'film', color: '#0891B2', kind: 'expense' },
  { id: 'family', name: 'Family & kids', icon: 'people', color: '#EA580C', kind: 'expense' },
  { id: 'gifts', name: 'Gifts & occasions', icon: 'gift', color: '#C9A24A', kind: 'expense' },
  { id: 'charity', name: 'Charity & sadaqa', icon: 'heart', color: '#059669', kind: 'expense' },
  { id: 'personal_care', name: 'Personal care', icon: 'sparkles', color: '#9333EA', kind: 'expense' },
  { id: 'other', name: 'Other', icon: 'ellipsis-horizontal', color: '#6B7280', kind: 'expense' },
  // Bills (fixed, recurring)
  { id: 'housing', name: 'Rent & housing', icon: 'home', color: '#8E1F2E', kind: 'bill' },
  { id: 'utilities', name: 'Utilities', icon: 'flash', color: '#CA8A04', kind: 'bill' },
  { id: 'telecom', name: 'Internet & mobile', icon: 'wifi', color: '#0EA5E9', kind: 'bill' },
  { id: 'school_fees', name: 'School & university fees', icon: 'library', color: '#4F46E5', kind: 'bill' },
  { id: 'subscriptions', name: 'Subscriptions & memberships', icon: 'repeat', color: '#E11D48', kind: 'bill' },
  { id: 'insurance', name: 'Insurance', icon: 'shield', color: '#475569', kind: 'bill' },
  { id: 'installments', name: 'Installments & loans', icon: 'card', color: '#B91C1C', kind: 'bill' },
  { id: 'household_help', name: 'Domestic help', icon: 'hand-left', color: '#78716C', kind: 'bill' },
  // Income
  { id: 'salary', name: 'Salary', icon: 'briefcase', color: '#16A34A', kind: 'income' },
  { id: 'freelance', name: 'Freelance & side work', icon: 'laptop', color: '#0D9488', kind: 'income' },
  { id: 'rent_income', name: 'Rent income', icon: 'key', color: '#65A30D', kind: 'income' },
  { id: 'remittance', name: 'Money from abroad', icon: 'globe', color: '#2563EB', kind: 'income' },
  { id: 'other_income', name: 'Other income', icon: 'add-circle', color: '#6B7280', kind: 'income' },
];
