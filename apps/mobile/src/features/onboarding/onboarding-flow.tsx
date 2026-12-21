import { parseAmount, type User } from '@masrofy/shared';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useAccounts } from '@/features/accounts/api';
import { useCompleteOnboarding, useDashboard } from '@/features/dashboard/api';
import { SafeToSpendCard } from '@/features/dashboard/safe-to-spend-card';
import { usePlan } from '@/features/plan/api';
import { PlanSection } from '@/features/plan/plan-section';
import { useMoneyErrorMessage } from '@/features/transactions/use-money-error';
import { useTranslation } from '@/i18n';
import { useAuthStore } from '@/store/auth-store';
import { spacing } from '@/theme';

import { BillTemplatesStep } from './bill-templates-step';
import { GoalsStep } from './goals-step';
import { MoneyStep } from './money-step';

const STEPS = ['welcome', 'income', 'bills', 'debts', 'goals', 'money', 'done'] as const;
type Step = (typeof STEPS)[number];
/** Steps that show "Step n of 5". */
const COUNTED: Step[] = ['income', 'bills', 'debts', 'goals', 'money'];

/** Income → bills → installments & gam'eya → goals → money now → your daily amount. */
export function OnboardingFlow() {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [cash, setCash] = useState('');
  const [cashError, setCashError] = useState<string>();
  const [finishedUser, setFinishedUser] = useState<User>();
  const step = STEPS[index] ?? 'welcome';
  const { data: plan } = usePlan();
  const { data: accounts } = useAccounts();
  const complete = useCompleteOnboarding();
  const dashboard = useDashboard();
  const setUser = useAuthStore((s) => s.setUser);
  const errorMessage = useMoneyErrorMessage();

  const next = () => setIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const back = () => setIndex((i) => Math.max(i - 1, 0));

  const finish = () => {
    let cashBalanceMinor: number | undefined;
    if (accounts?.length === 0 && cash.trim() !== '') {
      const parsed = parseAmount(cash, 'EGP');
      if (parsed === null) return setCashError(t('transactions.errors.amount'));
      cashBalanceMinor = parsed;
    }
    complete.mutate(
      { cashBalanceMinor },
      {
        onSuccess: (user) => {
          setFinishedUser(user);
          next();
        },
      },
    );
  };

  if (!plan || !accounts) return <ActivityIndicator />;

  const n = COUNTED.indexOf(step);
  const titles: Record<Step, string> = {
    welcome: t('onboarding.welcomeTitle'),
    income: t('onboarding.incomeTitle'),
    bills: t('onboarding.billsTitle'),
    debts: t('onboarding.debtsTitle'),
    goals: t('onboarding.goalsTitle'),
    money: t('onboarding.moneyTitle'),
    done: t('onboarding.doneTitle'),
  };
  const bodies: Partial<Record<Step, string>> = {
    welcome: t('onboarding.welcomeBody'),
    income: t('onboarding.incomeBody'),
    bills: t('onboarding.billsBody'),
    debts: t('onboarding.debtsBody'),
    goals: t('onboarding.goalsBody'),
    done: t('onboarding.doneBody'),
  };

  return (
    <View style={styles.flow}>
      {n >= 0 ? (
        <AppText variant="label" color="primary">
          {t('onboarding.step', { n: n + 1, total: COUNTED.length })}
        </AppText>
      ) : null}
      <AppText variant="title" accessibilityRole="header">
        {titles[step]}
      </AppText>
      {bodies[step] ? <AppText color="textMuted">{bodies[step]}</AppText> : null}

      {step === 'income' ? <PlanSection kind="incomes" plan={plan} showTitle={false} /> : null}
      {step === 'bills' ? <BillTemplatesStep plan={plan} /> : null}
      {step === 'debts' ? (
        <>
          <PlanSection kind="debts" plan={plan} />
          <PlanSection kind="gameyas" plan={plan} />
        </>
      ) : null}
      {step === 'goals' ? <GoalsStep plan={plan} /> : null}
      {step === 'money' ? (
        <MoneyStep
          accounts={accounts}
          cash={cash}
          onCashChange={(text) => {
            setCash(text);
            setCashError(undefined);
          }}
          cashError={cashError}
        />
      ) : null}
      {step === 'done' ? <SafeToSpendCard dashboard={dashboard.data} /> : null}

      {complete.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(complete.error)}
        </AppText>
      ) : null}

      <View style={styles.actions}>
        {step === 'welcome' ? <Button label={t('onboarding.start')} onPress={next} /> : null}
        {step === 'money' ? <Button label={t('onboarding.finish')} loading={complete.isPending} onPress={finish} /> : null}
        {step === 'done' ? (
          <Button label={t('onboarding.goHome')} onPress={() => finishedUser && setUser(finishedUser)} />
        ) : null}
        {n >= 0 && step !== 'money' ? <Button label={t('onboarding.next')} onPress={next} /> : null}
        {n > 0 ? <Button variant="ghost" label={t('onboarding.back')} onPress={back} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flow: { gap: spacing(4) },
  actions: { gap: spacing(2), marginTop: spacing(2) },
});
