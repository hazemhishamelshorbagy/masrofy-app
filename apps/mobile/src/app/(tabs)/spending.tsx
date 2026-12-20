import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useTranslation } from '@/i18n';

export default function SpendingScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('spending.title')}
      </AppText>
      <EmptyState icon="pie-chart-outline" title={t('common.comingSoon')} message={t('spending.empty')} />
    </Screen>
  );
}
