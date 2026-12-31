import type { Dashboard } from '@masrofy/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { type ColorTokens, radius, softShadow, spacing, useTheme } from '@/theme';

type Notice = { key: string; text: string; tone: keyof ColorTokens; action?: { label: string; onPress: () => void } };

/** Short messages under the hero card: salary late, overspent, your gam'eya turn… */
function useNotices(d: Dashboard): Notice[] {
  const { t } = useTranslation();
  const s = d.safeToSpend;
  const c = d.baseCurrency;
  const list: Notice[] = [];
  if (d.planEmpty) {
    list.push({ key: 'empty', text: t('home.setupHint'), tone: 'info', action: { label: t('home.setupPlan'), onPress: () => router.push('/plan') } });
  }
  if (s.salaryLate) {
    list.push({
      key: 'late',
      text: t('home.salaryLate'),
      tone: 'warning',
      action: { label: t('home.addSalary'), onPress: () => router.push('/transactions/new') },
    });
  }
  if (s.overspentMinor > 0) list.push({ key: 'over', text: t('home.overspent', { amount: money(s.overspentMinor, c) }), tone: 'danger' });
  if (s.goalsPaused) list.push({ key: 'paused', text: t('home.goalsPaused'), tone: 'warning' });
  for (const turn of s.gameyaTurns) {
    list.push({ key: `turn-${turn.name}`, text: t('home.gameyaTurn', { name: turn.name, amount: money(turn.payoutMinor, c) }), tone: 'success' });
  }
  if (s.missingRates.length) list.push({ key: 'rates', text: t('home.missingRates', { currencies: s.missingRates.join(', ') }), tone: 'warning' });
  if (s.mode === 'firstCycle') list.push({ key: 'first', text: t('home.firstCycle'), tone: 'textMuted' });
  if (s.mode === 'runway' && !d.planEmpty) {
    list.push({
      key: 'runway',
      text: s.runwayDays === null ? t('home.runwayUnknown') : t('home.runway', { count: s.runwayDays }),
      tone: 'info',
    });
  }
  return list;
}

export function DashboardNotices({ dashboard }: { dashboard: Dashboard }) {
  const { colors } = useTheme();
  const notices = useNotices(dashboard);
  return (
    <>
      {notices.map((n) => (
        <View key={n.key} style={[styles.notice, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <View style={styles.row}>
            {/* A small dot in the notice's color; the words carry the meaning. */}
            <View style={[styles.dot, { backgroundColor: colors[n.tone] }]} />
            <AppText variant="body" accessibilityRole="alert" style={styles.flex}>
              {n.text}
            </AppText>
          </View>
          {n.action ? <Button variant="secondary" label={n.action.label} onPress={n.action.onPress} /> : null}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  notice: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(3) },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing(3) },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  flex: { flex: 1 },
});
