import type { Chance, MarketChance } from '@masrofy/shared';
import { AlertsBanner } from '@/features/alerts/alerts-banner';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useChances, useRestoreChances } from '@/features/chances/api';
import { ChanceCard } from '@/features/chances/chance-card';
import { MarketCard } from '@/features/chances/market-card';
import { mergeByScore } from '@/features/invest/format';
import { TodayPrices } from '@/features/invest/today-prices';
import { useTranslation } from '@/i18n';
import { radius, softShadow, spacing, useTheme } from '@/theme';

type Filter = 'all' | 'personal' | 'market';
const isMarket = (c: Chance | MarketChance): c is MarketChance => 'chanceId' in c;

/** Chances: tips from your own money and, once your emergency fund is full, market chances. Best first. */
export default function ChancesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const chances = useChances();
  const { data } = chances;
  const restore = useRestoreChances();
  const [filter, setFilter] = useState<Filter>('all');

  const personal = filter === 'market' ? [] : (data?.chances ?? []);
  const market = filter === 'personal' ? [] : (data?.market ?? []);
  const list = mergeByScore(personal, market);
  const showLock = data?.marketLock && filter !== 'personal';

  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">
        {t('chances.title')}
      </AppText>
      <AppText color="textMuted">{t('chances.intro')}</AppText>
      <AlertsBanner />
      <ChipSelect<Filter>
        options={[
          { value: 'all', label: t('chances.filters.all') },
          { value: 'personal', label: t('chances.filters.personal') },
          { value: 'market', label: t('chances.filters.market') },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {!data ? (
        <QueryStatus queries={[chances]} />
      ) : (
        <>
          {showLock ? (
            <View style={[styles.lock, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="subtitle">{t('chances.lock.title')}</AppText>
              <AppText color="textMuted">{t(`chances.lock.${data.marketLock}`)}</AppText>
              <Button variant="secondary" label={t('chances.lock.action')} onPress={() => router.push('/goals')} />
            </View>
          ) : null}
          {list.length === 0 && !showLock ? (
            <EmptyState
              icon="checkmark-circle-outline"
              title={t('chances.noneTitle')}
              message={filter === 'market' ? t('chances.noMarket') : t('chances.none')}
            />
          ) : (
            list.map((c) =>
              isMarket(c) ? (
                <MarketCard key={c.chanceId} chance={c} currency={data.baseCurrency} />
              ) : (
                <ChanceCard key={c.id} chance={c} currency={data.baseCurrency} />
              ),
            )
          )}
          {data.hiddenCount > 0 ? (
            <Button
              variant="ghost"
              label={t('chances.showHidden', { count: data.hiddenCount })}
              loading={restore.isPending}
              onPress={() => restore.mutate()}
            />
          ) : null}
        </>
      )}
      {filter !== 'personal' ? <TodayPrices /> : null}
      <ListRow icon="wallet" title={t('holdings.title')} subtitle={t('holdings.moreSubtitle')} onPress={() => router.push('/holdings')} />
      <ListRow icon="notifications" title={t('alerts.title')} subtitle={t('alerts.subtitle')} onPress={() => router.push('/alerts')} />
      <ListRow icon="document-text" title={t('compare.title')} subtitle={t('compare.subtitle')} onPress={() => router.push('/invest/compare')} />
      <ListRow icon="options" title={t('invest.profileTitle')} subtitle={t('invest.profileSubtitle')} onPress={() => router.push('/invest/profile')} />
      <ListRow icon="ribbon" title={t('invest.trackTitle')} subtitle={t('invest.trackSubtitle')} onPress={() => router.push('/invest/track-record')} />
      <AppText variant="caption" color="textMuted">
        {t('chances.disclaimer')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lock: { borderRadius: radius.card, ...softShadow, padding: spacing(4), gap: spacing(2) },
});
