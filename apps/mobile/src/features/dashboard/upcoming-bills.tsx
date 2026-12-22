import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ListRow } from '@/components/list-row';
import { useUpcomingBills } from '@/features/analytics/api';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { spacing } from '@/theme';

/** Bills due in the next 7 days, so nothing surprises you. Hidden when there are none. */
export function UpcomingBills({ currency }: { currency: string }) {
  const { t } = useTranslation();
  const { data = [] } = useUpcomingBills(7);
  if (data.length === 0) return null;

  return (
    <View style={styles.section}>
      <AppText variant="subtitle" accessibilityRole="header">
        {t('home.upcomingTitle')}
      </AppText>
      {data.slice(0, 4).map(({ bill, dueDate, inDays }) => (
        <ListRow
          key={`${bill.id}-${dueDate}`}
          icon="calendar"
          iconColor={inDays <= 1 ? 'warning' : 'primary'}
          title={bill.name}
          subtitle={inDays === 0 ? t('home.dueToday') : inDays === 1 ? t('home.dueTomorrow') : t('home.dueIn', { count: inDays })}
          value={money(bill.amountMinor, currency)}
          onPress={() => router.push({ pathname: '/plan/[kind]/[id]', params: { kind: 'bills', id: bill.id } })}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing(2) } });
