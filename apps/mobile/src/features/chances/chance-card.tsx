import type { Chance } from '@masrofy/shared';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useCategories } from '@/features/reference/api';
import { useTranslation } from '@/i18n';
import { radius, softShadow, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { useDismissChance } from './api';
import { CHANCE_ICONS, chanceHref } from './chance-link';
import { chanceText } from './chance-text';

/** One chance: what we noticed, what to do, a button to do it and "Not now". */
export function ChanceCard({ chance, currency }: { chance: Chance; currency: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: categories = [] } = useCategories();
  const dismiss = useDismissChance();
  const text = chanceText(chance, {
    t,
    currency,
    categoryName: (id) => categories.find((c) => c.id === id)?.name ?? id,
  });

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name={CHANCE_ICONS[chance.kind]} size={20} color={colors.primary} />
        </View>
        <AppText variant="subtitle" style={styles.flex}>
          {text.title}
        </AppText>
      </View>
      <AppText color="textMuted">{text.body}</AppText>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text.action}
          onPress={() => router.push(chanceHref(chance))}
          style={[styles.action, { backgroundColor: colors.primary }]}>
          <AppText variant="label" color="onPrimary">
            {text.action}
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chances.notNow')}
          disabled={dismiss.isPending}
          onPress={() => dismiss.mutate(chance.id)}
          style={styles.action}>
          <AppText variant="label" color="primary">
            {t('chances.notNow')}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(2) },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing(2), marginTop: spacing(1) },
  action: { minHeight: TOUCH_TARGET, paddingHorizontal: spacing(4), borderRadius: radius.pill, justifyContent: 'center' },
});
