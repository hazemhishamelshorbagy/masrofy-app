import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useTranslation } from '@/i18n';

export default function ChancesScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('chances.title')}
      </AppText>
      <EmptyState icon="trending-up-outline" title={t('common.comingSoon')} message={t('chances.empty')} />
      <AppText variant="caption" color="textMuted">
        {t('chances.disclaimer')}
      </AppText>
    </Screen>
  );
}
