import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ToggleRow } from '@/components/toggle-row';
import { useBudget, useSaveBudget } from '@/features/budgets/api';
import { type BudgetDraft, budgetInputFromDraft, draftFromBudget } from '@/features/budgets/budget-form';
import { useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

/** Set the monthly limits. Leave a field empty for "no limit". */
export default function EditBudgetScreen() {
  const { data: budget } = useBudget();
  const { data: categories } = useCategories();
  if (!budget || !categories) return <ActivityIndicator style={styles.loading} />;
  return <BudgetEditor initial={draftFromBudget(budget.isEmpty ? undefined : budget)} />;
}

function BudgetEditor({ initial }: { initial: BudgetDraft }) {
  const { t } = useTranslation();
  const { data: categories = [] } = useCategories();
  const save = useSaveBudget();
  const [draft, setDraft] = useState(initial);
  const [invalid, setInvalid] = useState<string[]>([]);
  // Bills first is less useful here: everyday categories are where budgets help most.
  const spending = [...categories.filter((c) => c.kind === 'expense'), ...categories.filter((c) => c.kind === 'bill')];
  const amountError = (key: string) => (invalid.includes(key) ? t('transactions.errors.amount') : undefined);

  const submit = () => {
    const result = budgetInputFromDraft(draft);
    setInvalid(result.invalid);
    if (result.input) save.mutate(result.input, { onSuccess: () => router.back() });
  };

  return (
    <Screen keyboard edges={['bottom']}>
      <AppText color="textMuted">{t('budgets.editHint')}</AppText>
      <TextField
        label={t('budgets.totalLimit')}
        hint={t('budgets.emptyMeansNone')}
        value={draft.total}
        onChangeText={(total) => setDraft((d) => ({ ...d, total }))}
        keyboardType="decimal-pad"
        placeholder="0"
        error={amountError('total')}
      />
      <AppText variant="subtitle" accessibilityRole="header">
        {t('budgets.byCategory')}
      </AppText>
      {spending.map((c) => (
        <TextField
          key={c.id}
          label={c.name}
          value={draft.categories[c.id] ?? ''}
          onChangeText={(text) => setDraft((d) => ({ ...d, categories: { ...d.categories, [c.id]: text } }))}
          keyboardType="decimal-pad"
          placeholder={t('budgets.noLimit')}
          error={amountError(c.id)}
        />
      ))}
      <ToggleRow
        label={t('budgets.notify80')}
        value={draft.notify80}
        onChange={(notify80) => setDraft((d) => ({ ...d, notify80 }))}
      />
      <ToggleRow
        label={t('budgets.notifyExceed')}
        value={draft.notifyExceed}
        onChange={(notifyExceed) => setDraft((d) => ({ ...d, notifyExceed }))}
      />
      {save.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {t('common.somethingWrong')}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={save.isPending} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({ loading: { marginTop: spacing(10) } });
