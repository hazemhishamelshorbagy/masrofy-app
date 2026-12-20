import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

type Props = { title: string; subtitle: string };

export function AuthHeader({ title, subtitle }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <AppText variant="hero" color="primary" accessibilityRole="header">
        {t('common.appName')}
      </AppText>
      <AppText variant="title">{title}</AppText>
      <AppText color="textMuted">{subtitle}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({ header: { gap: spacing(2), marginTop: spacing(8), marginBottom: spacing(4) } });
