import { router } from 'expo-router';

import { ListRow } from '@/components/list-row';
import { useTranslation } from '@/i18n';
import { money, shortDate } from '@/lib/format';

import { useZakat } from './api';

/** Home: one line about zakat, only for users who turned zakat on. */
export function ZakatCard() {
  const { t } = useTranslation();
  const { data: z } = useZakat();
  if (!z) return null;
  const e = z.estimate;
  const c = z.baseCurrency;
  const subtitle = !z.profile
    ? t('zakat.home.setUp')
    : e.aboveNisab === false
      ? t('zakat.home.below')
      : !e.hawl
        ? t('zakat.home.amount', { amount: money(e.dueMinor, c) })
        : e.leftMinor === 0 && e.dueMinor > 0
          ? t('zakat.home.paid')
          : t('zakat.home.due', { amount: money(e.leftMinor, c), date: shortDate(`${e.hawl.dueDate}T12:00:00`) });
  return <ListRow icon="moon" title={t('zakat.title')} subtitle={subtitle} onPress={() => router.push('/zakat')} />;
}
