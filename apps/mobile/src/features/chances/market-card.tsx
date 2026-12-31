import type { MarketChance } from '@masrofy/shared';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { boughtParams } from '@/features/holdings/holding-text';
import { percent, signedPercent } from '@/features/invest/format';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { radius, softShadow, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { useDismissChance } from './api';

/** A market chance: odds from history, gain after costs, a suggested amount and the record behind it. */
export function MarketCard({ chance, currency }: { chance: MarketChance; currency: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const dismiss = useDismissChance();
  const [why, setWhy] = useState(false);
  const c = chance;
  // "I bought it" opens "What I own" ready for this market (the suggested amount filled in).
  const bought = boughtParams(c.asset.symbol, c.suggestedMinor);
  const icon = c.asset.class === 'crypto' ? 'logo-bitcoin' : c.asset.class === 'fx' ? 'swap-horizontal' : 'trending-up';
  const lines = [
    t('chances.market.odds', { n: c.nMatches, pUp: percent(c.pUpBps), median: signedPercent(c.medianBps), p10: signedPercent(c.p10Bps) }),
    t('chances.market.net', { cost: signedPercent(c.costBps).replace('+', ''), net: signedPercent(c.netBps) }),
    c.news.count >= 5
      ? t('chances.market.news', { up: c.news.up, down: c.news.down, count: c.news.count })
      : t('chances.market.newsFew'),
    c.suggestedMinor > 0 ? t('chances.market.amount', { amount: money(c.suggestedMinor, currency) }) : t('chances.market.noSpare'),
  ];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name={icon} size={20} color={colors.primary} />
        </View>
        <View style={styles.flex}>
          <AppText variant="subtitle">{t(`chances.market.${c.signal}`, { asset: c.asset.name })}</AppText>
          <AppText variant="caption" color="textMuted">
            {t(`chances.market.risk${c.riskLevel}`)} · {t('chances.market.horizon')}
          </AppText>
        </View>
      </View>
      {lines.map((line) => (
        <AppText key={line} color="textMuted">
          {line}
        </AppText>
      ))}
      {why ? (
        <View style={[styles.why, { backgroundColor: colors.surfaceMuted }]}>
          <AppText variant="label">{t('chances.market.whyTitle')}</AppText>
          <AppText variant="caption">{c.strategy.description}</AppText>
          {c.track ? (
            <AppText variant="caption">
              {t('chances.market.track', { hit: percent(c.track.hitRateBps), n: c.track.signals, avg: signedPercent(c.track.avgNetBps) })}
            </AppText>
          ) : null}
          {c.news.headlines.map((h) => (
            <AppText key={h.link} variant="caption" color="textMuted" numberOfLines={2}>
              • {h.title}
              {h.source ? ` (${h.source})` : ''}
            </AppText>
          ))}
          <AppText variant="caption" color="textMuted">
            {t('chances.market.noGuarantee')}
          </AppText>
        </View>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={why ? t('chances.market.hideWhy') : t('chances.market.why')}
          onPress={() => setWhy(!why)}
          style={[styles.action, { borderColor: colors.border, borderWidth: 1 }]}>
          <AppText variant="label" color="primary">
            {why ? t('chances.market.hideWhy') : t('chances.market.why')}
          </AppText>
        </Pressable>
        {bought ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chances.market.bought')}
            onPress={() => router.push({ pathname: '/holdings/edit', params: bought })}
            style={[styles.action, { backgroundColor: colors.primary }]}>
            <AppText variant="label" style={{ color: colors.onPrimary }}>
              {t('chances.market.bought')}
            </AppText>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chances.notNow')}
          disabled={dismiss.isPending}
          onPress={() => dismiss.mutate(c.chanceId)}
          style={styles.action}>
          <AppText variant="label" color="primary">
            {t('chances.notNow')}
          </AppText>
        </Pressable>
      </View>
      <AppText variant="caption" color="textMuted">
        {t('chances.disclaimer')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(2) },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  why: { borderRadius: radius.card, padding: spacing(3), gap: spacing(1) },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2), marginTop: spacing(1) },
  action: { minHeight: TOUCH_TARGET, paddingHorizontal: spacing(4), borderRadius: radius.pill, justifyContent: 'center' },
});
