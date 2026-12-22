import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChipSelect } from '@/components/chip-select';
import { Fab } from '@/components/fab';
import { Screen } from '@/components/screen';
import { SpendingOverview } from '@/features/analytics/spending-overview';
import { TransactionList } from '@/features/transactions/transaction-list';
import { useTranslation } from '@/i18n';

type View_ = 'overview' | 'transactions';

export default function SpendingScreen() {
  const { t } = useTranslation();
  const [view, setView] = useState<View_>('overview');

  return (
    <View style={styles.flex}>
      <Screen edges={['top']}>
        <AppText variant="title" accessibilityRole="header">
          {t('spending.title')}
        </AppText>
        <ChipSelect<View_>
          options={[
            { value: 'overview', label: t('spending.overview') },
            { value: 'transactions', label: t('spending.transactions') },
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'overview' ? <SpendingOverview /> : <TransactionList />}
        {/* Room so the floating button never covers the last row. */}
        <View style={styles.fabSpace} />
      </Screen>
      <Fab label={t('transactions.add')} onPress={() => router.push('/transactions/new')} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fabSpace: { height: 64 },
});
