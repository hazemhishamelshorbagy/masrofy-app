import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { useTranslation } from '@/i18n';
import { useAuthStore } from '@/store/auth-store';
import { radius, spacing, useTheme } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const name = useAuthStore((s) => s.user?.name ?? '');

  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('home.greeting', { name })}
      </AppText>
      {/* The "safe to spend today" hero card. The real number arrives in milestone 3. */}
      <View style={[styles.hero, { backgroundColor: colors.heroStart }]}>
        <AppText variant="label" color="onPrimary">
          {t('home.safeToSpend')}
        </AppText>
        <AppText variant="hero" color="onPrimary">
          —
        </AppText>
        <AppText variant="caption" color="onPrimary">
          {t('home.setupHint')}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.card, padding: spacing(6), gap: spacing(2) },
});
