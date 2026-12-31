import { QueryStatus } from '@/components/query-status';
import { AlertsBanner } from '@/features/alerts/alerts-banner';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Fab } from '@/components/fab';
import { Screen } from '@/components/screen';
import { NetWorthCard } from '@/features/accounts/net-worth-card';
import { BestChance } from '@/features/chances/best-chance';
import { BudgetNotice } from '@/features/budgets/budget-notice';
import { useDashboard } from '@/features/dashboard/api';
import { BreakdownCard } from '@/features/dashboard/breakdown-card';
import { DashboardNotices } from '@/features/dashboard/notices';
import { RecentTransactions } from '@/features/dashboard/recent-transactions';
import { SafeToSpendCard } from '@/features/dashboard/safe-to-spend-card';
import { UpcomingBills } from '@/features/dashboard/upcoming-bills';
import { ZakatCard } from '@/features/zakat/zakat-card';
import { useTranslation } from '@/i18n';
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const name = useAuthStore((s) => s.user?.name ?? '');
  const faith = useAuthStore((s) => s.user?.faithLayerEnabled ?? false);
  const dashboardQuery = useDashboard();
  const dashboard = dashboardQuery.data;

  return (
    <View style={styles.flex}>
      <Screen edges={['top']}>
        <AppText variant="title" accessibilityRole="header">
          {t('home.greeting', { name })}
        </AppText>
        {dashboardQuery.isError && !dashboard ? <QueryStatus queries={[dashboardQuery]} /> : <SafeToSpendCard dashboard={dashboard} />}
        {/* The ledger rule: a black line between "today's number" and everything else. */}
        <View style={[styles.rule, { backgroundColor: colors.text }]} />
        <AlertsBanner />
        {dashboard ? <DashboardNotices dashboard={dashboard} /> : null}
        <BudgetNotice />
        {dashboard ? <UpcomingBills currency={dashboard.baseCurrency} /> : null}
        {faith ? <ZakatCard /> : null}
        <BestChance />
        {dashboard && !dashboard.planEmpty ? <BreakdownCard dashboard={dashboard} /> : null}
        <RecentTransactions />
        <NetWorthCard linkToAccounts />
        {/* Room so the floating button never covers the last card. */}
        <View style={styles.fabSpace} />
      </Screen>
      <Fab label={t('transactions.add')} onPress={() => router.push('/transactions/new')} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fabSpace: { height: 64 },
  rule: { height: 1 },
});
