import { NISAB_GOLD_GRAMS, type ZakatAsset } from '@masrofy/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { GradientCard } from '@/components/gradient-card';
import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { ProgressBar } from '@/components/progress-bar';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { useUpdateMe } from '@/features/plan/api';
import { useUndoZakatPayment, useZakat } from '@/features/zakat/api';
import { gramsText } from '@/features/zakat/grams';
import { useTranslation } from '@/i18n';
import { confirmAsync } from '@/lib/confirm';
import { money, shortDate } from '@/lib/format';
import { radius, softShadow, spacing, useTheme } from '@/theme';

const day = (date: string) => shortDate(`${date}T12:00:00`);

/** Zakat & giving: is zakat due, how much, when, what was paid, and other giving this year. */
export default function ZakatScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const zakat = useZakat();
  const z = zakat.data;
  const updateMe = useUpdateMe();
  const undo = useUndoZakatPayment();
  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];

  if (!z) return <QueryStatus queries={[zakat]} />;
  const c = z.baseCurrency;

  // Zakat is opt-in.
  if (!z.enabled) {
    return (
      <Screen edges={['bottom']}>
        <View style={card}>
          <AppText variant="subtitle">{t('zakat.intro.title')}</AppText>
          <AppText color="textMuted">{t('zakat.intro.body')}</AppText>
        </View>
        <Button label={t('zakat.intro.turnOn')} loading={updateMe.isPending} onPress={() => updateMe.mutate({ faithLayerEnabled: true })} />
      </Screen>
    );
  }

  const e = z.estimate;
  const p = z.profile;
  const assetTitle = (a: ZakatAsset) => a.label || t(`zakat.kinds.${a.kind}`);
  const assetSubtitle = (a: ZakatAsset) =>
    a.kind === 'gold' && a.milligrams && a.karat
      ? t('zakat.goldLine', { grams: gramsText(a.milligrams), karat: a.karat })
      : [t(`zakat.kinds.${a.kind}`), a.currency !== c && a.valueMinor && a.currency ? money(a.valueMinor, a.currency) : null]
          .filter(Boolean)
          .join(' · ');

  let hero: { label: string; amount: string | null; lines: string[] };
  if (!p) hero = { label: t('zakat.title'), amount: null, lines: [t('zakat.needPrice')] };
  else if (e.aboveNisab === false)
    hero = {
      label: t('zakat.dueLabel'),
      amount: t('zakat.noneNow'),
      lines: [t('zakat.belowNisab', { amount: money(e.zakatableMinor, c), nisab: money(e.nisabMinor ?? 0, c) })],
    };
  else
    hero = {
      label: t('zakat.dueLabel'),
      amount: money(e.dueMinor, c),
      lines: [
        e.hawl ? t('zakat.dueOn', { date: day(e.hawl.dueDate) }) : t('zakat.needHawl'),
        ...(e.paidMinor > 0 ? [t('zakat.paidLeft', { paid: money(e.paidMinor, c), left: money(e.leftMinor, c) })] : []),
        ...(e.monthlySetAsideMinor > 0 ? [t('zakat.setAside', { amount: money(e.monthlySetAsideMinor, c) })] : []),
      ],
    };

  const lines = [
    { label: t('zakat.lines.accounts'), value: money(e.accountsMinor, c) },
    { label: t('zakat.lines.assets'), value: money(e.assetsMinor, c) },
    ...(e.debtsDueMinor ? [{ label: t('zakat.lines.debts'), value: `−${money(e.debtsDueMinor, c)}` }] : []),
    ...(e.paidMinor ? [{ label: t('zakat.lines.paid'), value: `+${money(e.paidMinor, c)}` }] : []),
    { label: t('zakat.lines.total'), value: money(e.zakatableMinor, c), strong: true },
  ];

  return (
    <Screen edges={['bottom']}>
      <GradientCard>
        <AppText variant="label" color="textMuted">
          {hero.label}
        </AppText>
        {hero.amount ? <AppText variant="hero">{hero.amount}</AppText> : null}
        {e.hawl && e.aboveNisab ? (
          <>
            <ProgressBar percent={e.hawl.percent} />
            <AppText variant="caption" color="textMuted">
              {t('zakat.daysHeld', { days: e.hawl.daysHeld, percent: e.hawl.percent })}
            </AppText>
          </>
        ) : null}
        {hero.lines.map((line) => (
          <AppText key={line}>{line}</AppText>
        ))}
      </GradientCard>

      {p ? (
        <Button label={t('zakat.pay')} onPress={() => router.push({ pathname: '/zakat/pay', params: { left: String(e.leftMinor) } })} />
      ) : null}
      <Button variant={p ? 'secondary' : 'primary'} label={p ? t('zakat.settings') : t('zakat.setUp')} onPress={() => router.push('/zakat/settings')} />

      {p ? (
        <View style={card}>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('zakat.howTitle')}
          </AppText>
          {lines.map((line) => (
            <View key={line.label} style={styles.line}>
              <AppText color={line.strong ? 'text' : 'textMuted'} style={styles.flex}>
                {line.label}
              </AppText>
              <AppText variant={line.strong ? 'label' : 'body'}>{line.value}</AppText>
            </View>
          ))}
          <AppText variant="caption" color="textMuted">
            {t('zakat.nisabLine', {
              grams: NISAB_GOLD_GRAMS,
              karat: p.nisabKarat,
              nisab: money(e.nisabMinor ?? 0, c),
              date: day(p.goldPriceDate),
            })}
          </AppText>
          {z.missingRates.length ? (
            <AppText variant="caption" color="danger">
              {t('zakat.missingRates', { currencies: z.missingRates.join(', ') })}
            </AppText>
          ) : null}
        </View>
      ) : null}

      <AppText variant="subtitle" accessibilityRole="header">
        {t('zakat.assetsTitle')}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {t('zakat.assetsHint')}
      </AppText>
      {z.assets.map((a) => (
        <ListRow
          key={a.id}
          icon={a.kind === 'gold' ? 'diamond' : 'briefcase'}
          title={assetTitle(a)}
          subtitle={assetSubtitle(a)}
          value={a.baseValueMinor !== null ? money(a.baseValueMinor, c) : '—'}
          onPress={() => router.push({ pathname: '/zakat/asset', params: { id: a.id } })}
        />
      ))}
      {z.holdingsMinor > 0 ? (
        <ListRow
          icon="wallet"
          title={t('zakat.holdingsRow')}
          subtitle={t('zakat.holdingsHint')}
          value={money(z.holdingsMinor, c)}
          onPress={() => router.push('/holdings')}
        />
      ) : null}
      <Button variant="secondary" label={t('zakat.addAsset')} onPress={() => router.push('/zakat/asset')} />

      <AppText variant="subtitle" accessibilityRole="header">
        {t('zakat.paymentsTitle')}
      </AppText>
      {z.payments.length === 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('zakat.noPayments')}
        </AppText>
      ) : (
        z.payments.map((pay) => (
          <ListRow
            key={pay.id}
            icon="checkmark-circle"
            iconColor="success"
            title={money(pay.amountMinor, c)}
            subtitle={[pay.recipient, shortDate(pay.paidAt), pay.transactionId ? t('debts.withExpense') : null].filter(Boolean).join(' · ')}
            onPress={async () => {
              if (await confirmAsync(t('zakat.undoConfirm'), t('debts.undo'), t('common.cancel'))) undo.mutate(pay.id);
            }}
          />
        ))
      )}

      <View style={card}>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('zakat.givingTitle', { year: z.giving.year })}
        </AppText>
        <View style={styles.line}>
          <AppText color="textMuted" style={styles.flex}>
            {t('zakat.givingZakat')}
          </AppText>
          <AppText>{money(z.giving.zakatMinor, c)}</AppText>
        </View>
        <View style={styles.line}>
          <AppText color="textMuted" style={styles.flex}>
            {t('zakat.givingSadaqa')}
          </AppText>
          <AppText>{money(z.giving.sadaqaMinor, c)}</AppText>
        </View>
        <AppText variant="caption" color="textMuted">
          {t('zakat.sadaqaHint')}
        </AppText>
      </View>

      <AppText variant="caption" color="textMuted">
        {t('zakat.disclaimer')}
      </AppText>
      <Button
        variant="ghost"
        label={t('zakat.turnOff')}
        onPress={async () => {
          if (await confirmAsync(t('zakat.turnOffConfirm'), t('zakat.turnOff'), t('common.cancel'))) {
            updateMe.mutate({ faithLayerEnabled: false });
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...softShadow, padding: spacing(5), gap: spacing(2) },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
});
