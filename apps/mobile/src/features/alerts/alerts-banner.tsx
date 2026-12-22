import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTranslation } from '@/i18n';
import { radius, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { alertHitText, alertTitle } from './alert-text';
import { useAlerts, useSeenAlert } from './api';

/** Price alerts that were reached and not dismissed yet: on Home and in Chances. */
export function AlertsBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useAlerts();
  const seen = useSeenAlert();
  const hits = (data ?? []).filter((a) => a.status === 'hit');
  if (hits.length === 0) return null;
  return (
    <View style={styles.list}>
      {hits.map((a) => (
        <View key={a.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.primary }]} accessibilityRole="alert">
          <View style={styles.head}>
            <Ionicons name="notifications" size={20} color={colors.primary} />
            <AppText variant="label" style={styles.flex}>
              {t('alerts.reached')}
            </AppText>
          </View>
          <AppText>{alertTitle(a, t)}</AppText>
          <AppText color="textMuted">{alertHitText(a, t)}</AppText>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/alerts')}
              style={[styles.action, { borderColor: colors.border, borderWidth: 1 }]}>
              <AppText variant="label" color="primary">
                {t('alerts.open')}
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={seen.isPending} onPress={() => seen.mutate(a.id)} style={styles.action}>
              <AppText variant="label" color="primary">
                {t('alerts.gotIt')}
              </AppText>
            </Pressable>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing(3) },
  card: { borderRadius: radius.card, borderWidth: 1, padding: spacing(4), gap: spacing(1) },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2), marginTop: spacing(1) },
  action: { minHeight: TOUCH_TARGET, paddingHorizontal: spacing(4), borderRadius: radius.pill, justifyContent: 'center' },
});
