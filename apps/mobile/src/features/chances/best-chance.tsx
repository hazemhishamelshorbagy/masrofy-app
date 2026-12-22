import { router } from 'expo-router';

import { ListRow } from '@/components/list-row';
import { useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';

import { useChances } from './api';
import { CHANCE_ICONS } from './chance-link';
import { chanceText } from './chance-text';

/** Home: the top chance, one tap from the Chances tab. Nothing when there is none. */
export function BestChance() {
  const { t } = useTranslation();
  const { data } = useChances();
  const { data: categories = [] } = useCategories();
  const top = data?.chances[0];
  if (!data || !top) return null;
  const text = chanceText(top, {
    t,
    currency: data.baseCurrency,
    categoryName: (id) => categories.find((c) => c.id === id)?.name ?? id,
  });
  return (
    <ListRow
      icon={CHANCE_ICONS[top.kind]}
      title={data.chances.length > 1 ? t('chances.more', { count: data.chances.length - 1 }) : t('chances.best')}
      subtitle={text.title}
      onPress={() => router.push('/chances')}
    />
  );
}
