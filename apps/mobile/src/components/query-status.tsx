import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { ApiRequestError } from '@/lib/api-client';
import { radius, softShadow, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';

/** What a screen needs from a TanStack query to say "loading" or "failed, try again". */
export type QueryLike = { isError: boolean; error: unknown; refetch: () => unknown };

/**
 * Stands in for a screen (or a card) while its data loads. If a request failed, it says why in
 * plain words and offers "Try again" instead of spinning forever.
 */
export function QueryStatus({ queries, compact = false }: { queries: QueryLike[]; compact?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const failed = queries.filter((q) => q.isError);

  if (failed.length === 0) {
    return (
      <View style={[styles.loading, compact && styles.compact]} accessible accessibilityLabel={t('common.loading')}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const offline = failed.some((q) => q.error instanceof ApiRequestError && q.error.code === 'NETWORK_ERROR');
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="alert">
      <Ionicons name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'} size={32} color={colors.danger} />
      <AppText variant="subtitle" style={styles.center}>
        {t(offline ? 'common.offlineTitle' : 'common.errorTitle')}
      </AppText>
      <AppText color="textMuted" style={styles.center}>
        {t(offline ? 'common.networkError' : 'common.somethingWrong')}
      </AppText>
      <Button label={t('common.retry')} variant="secondary" onPress={() => failed.forEach((q) => q.refetch())} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: spacing(12), alignItems: 'center' },
  compact: { paddingVertical: spacing(4) },
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(6), alignItems: 'center', gap: spacing(3), margin: spacing(4) },
  center: { textAlign: 'center' },
});
