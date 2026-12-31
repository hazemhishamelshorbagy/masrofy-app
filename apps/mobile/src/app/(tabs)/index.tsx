import { QueryStatus } from '@/components/query-status';
import { AlertsBanner } from '@/features/alerts/alerts-banner';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Fab } from '@/components/fab';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { NetWorthCard } from '@/features/accounts/net-worth-card';
import { BestChance } from '@/features/chances/best-chance';
import { BudgetNotice } from '@/features/budgets/budget-notice';
import { useDashboard } from '@/features/dashboard/api';
import { BreakdownCard } from '@/features/dashboard/breakdown-card';
import { CategoryTiles } from '@/features/dashboard/category-tiles';
import { DailyBars } from '@/features/dashboard/daily-bars';
import { DashboardNotices } from '@/features/dashboard/notices';
import { RecentTransactions } from '@/features/dashboard/recent-transactions';
import { SafeToSpendCard } from '@/features/dashboard/safe-to-spend-card';
import { UpcomingBills } from '@/features/dashboard/upcoming-bills';
import { ZakatCard } from '@/features/zakat/zakat-card';
import { useTranslation } from '@/i18n';
import { useAuthStore } from '@/store/auth-store';

export default function HomeScreen() {
  const { t } = useTranslation();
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
        <NetWorthCard linkToAccounts />
        <Sheet>
          <AlertsBanner />
          {dashboard ? <DashboardNotices dashboard={dashboard} /> : null}
          <BudgetNotice />
          {dashboard ? <DailyBars dailyMinor={dashboard.safeToSpend.dailyMinor} currency={dashboard.baseCurrency} /> : null}
          {dashboard ? <CategoryTiles currency={dashboard.baseCurrency} /> : null}
          {dashboard ? <UpcomingBills currency={dashboard.baseCurrency} /> : null}
          {faith ? <ZakatCard /> : null}
          <BestChance />
          {dashboard && !dashboard.planEmpty ? <BreakdownCard dashboard={dashboard} /> : null}
          <RecentTransactions />
          {/* Room so the floating button never covers the last card. */}
          <View style={styles.fabSpace} />
        </Sheet>
      </Screen>
      <Fab label={t('transactions.add')} onPress={() => router.push('/transactions/new')} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fabSpace: { height: 64 },
});
