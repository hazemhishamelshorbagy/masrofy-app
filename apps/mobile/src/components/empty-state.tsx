import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { radius, softShadow, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
};

/** Placeholder card for tabs that are not built yet. */
export function EmptyState({ icon, title, message }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Ionicons name={icon} size={40} color={colors.primary} accessibilityElementsHidden />
      <AppText variant="subtitle">{title}</AppText>
      <AppText color="textMuted" style={styles.center}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(6), alignItems: 'center', gap: spacing(2) },
  center: { textAlign: 'center' },
});
