import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useTranslation } from '@/i18n';

export default function GoalsScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('goals.title')}
      </AppText>
      <EmptyState icon="flag-outline" title={t('common.comingSoon')} message={t('goals.empty')} />
    </Screen>
  );
}
