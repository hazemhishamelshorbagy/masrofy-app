import { ASSET_CLASSES, type AssetClass, type InvestProfile, RISK_PROFILES, type RiskProfile } from '@masrofy/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipSelect } from '@/components/chip-select';
import { QueryStatus } from '@/components/query-status';
import { Screen } from '@/components/screen';
import { ToggleRow } from '@/components/toggle-row';
import { useInvestProfile, useSafeToInvest, useSaveInvestProfile } from '@/features/invest/api';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';
import { radius, spacing, useTheme } from '@/theme';

const PERCENTS = ['10', '25', '50'] as const;

/** How much risk the user wants, how much of their spare money a chance may use, and which markets. */
export default function InvestProfileScreen() {
  const profile = useInvestProfile();
  const data = profile.data;
  if (!data) return <QueryStatus queries={[profile]} />;
  return <ProfileForm profile={data.profile} />;
}

function ProfileForm({ profile }: { profile: InvestProfile }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const base = useAuthStore((s) => s.user?.baseCurrency ?? 'EGP');
  const { data: safe } = useSafeToInvest();
  const save = useSaveInvestProfile();
  const [risk, setRisk] = useState<RiskProfile>(profile.riskLevel);
  const [maxPercent, setMaxPercent] = useState(String(profile.maxPercent));
  const [classes, setClasses] = useState<AssetClass[]>(profile.allowedClasses);
  const toggle = (c: AssetClass, on: boolean) => setClasses((list) => (on ? [...list, c] : list.filter((x) => x !== c)));

  const lines = safe
    ? [
        { label: t('invest.safe.cash'), value: money(safe.cashMinor, base) },
        { label: t('invest.safe.commitments'), value: `−${money(safe.commitmentsMinor, base)}` },
        { label: t('invest.safe.reserved'), value: `−${money(safe.reservedMinor, base)}` },
        { label: t('invest.safe.buffer'), value: `−${money(safe.bufferMinor, base)}` },
      ]
    : [];

  return (
    <Screen edges={['bottom']}>
      {safe ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText variant="label" color="textMuted">
            {t('invest.safe.title')}
          </AppText>
          <AppText variant="hero">{money(safe.safeMinor, base)}</AppText>
          {safe.lock ? (
            <AppText color="danger">{t(`chances.lock.${safe.lock}`)}</AppText>
          ) : (
            lines.map((l) => (
              <View key={l.label} style={styles.line}>
                <AppText color="textMuted" style={styles.flex}>
                  {l.label}
                </AppText>
                <AppText>{l.value}</AppText>
              </View>
            ))
          )}
        </View>
      ) : null}
      <ChipSelect<RiskProfile>
        label={t('invest.risk')}
        options={RISK_PROFILES.map((r) => ({ value: r, label: t(`invest.risks.${r}`) }))}
        value={risk}
        onChange={setRisk}
      />
      <AppText variant="caption" color="textMuted">
        {t(`invest.riskHints.${risk}`)}
      </AppText>
      <ChipSelect
        label={t('invest.maxPercent')}
        options={PERCENTS.map((p) => ({ value: p, label: `${p}%` }))}
        value={PERCENTS.includes(maxPercent as (typeof PERCENTS)[number]) ? maxPercent : undefined}
        onChange={setMaxPercent}
      />
      <AppText variant="label" color="textMuted">
        {t('invest.classes')}
      </AppText>
      {ASSET_CLASSES.map((c) => (
        <ToggleRow key={c} label={t(`invest.classNames.${c}`)} value={classes.includes(c)} onChange={(on) => toggle(c, on)} />
      ))}
      <Button
        label={t('common.save')}
        loading={save.isPending}
        onPress={() => save.mutate({ riskLevel: risk, maxPercent: Number(maxPercent), allowedClasses: classes }, { onSuccess: () => router.back() })}
      />
      <AppText variant="caption" color="textMuted">
        {t('chances.disclaimer')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, padding: spacing(5), gap: spacing(2) },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  flex: { flex: 1 },
});
