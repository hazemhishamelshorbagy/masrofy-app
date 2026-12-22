import { ActivityIndicator, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useChances, useRestoreChances } from '@/features/chances/api';
import { ChanceCard } from '@/features/chances/chance-card';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

/** Personal chances: tips from the user's own money, best first. Market chances come later. */
export default function ChancesScreen() {
  const { t } = useTranslation();
  const { data, isLoading } = useChances();
  const restore = useRestoreChances();

  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('chances.title')}
      </AppText>
      <AppText color="textMuted">{t('chances.intro')}</AppText>
      {isLoading || !data ? (
        <ActivityIndicator style={styles.loading} />
      ) : data.chances.length === 0 ? (
        <EmptyState icon="checkmark-circle-outline" title={t('chances.noneTitle')} message={t('chances.none')} />
      ) : (
        data.chances.map((c) => <ChanceCard key={c.id} chance={c} currency={data.baseCurrency} />)
      )}
      {data && data.hiddenCount > 0 ? (
        <Button
          variant="ghost"
          label={t('chances.showHidden', { count: data.hiddenCount })}
          loading={restore.isPending}
          onPress={() => restore.mutate()}
        />
      ) : null}
      <AppText variant="caption" color="textMuted">
        {t('chances.marketLater')}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {t('chances.disclaimer')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({ loading: { marginTop: spacing(6) } });
