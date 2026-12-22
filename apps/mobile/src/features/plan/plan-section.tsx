import type { Plan } from '@masrofy/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { useTranslation } from '@/i18n';
import { money, shortDate } from '@/lib/format';
import { spacing } from '@/theme';

import type { PlanKind } from './api';

type Row = { id: string; title: string; subtitle: string; value: string; icon: React.ComponentProps<typeof ListRow>['icon'] };

/** The rows of one part of the plan, in words a person reads at a glance. */
function useRows(kind: PlanKind, plan: Plan): Row[] {
  const { t } = useTranslation();
  switch (kind) {
    case 'incomes':
      return plan.incomes.map((i) => ({
        id: i.id,
        icon: 'cash',
        title: i.name,
        subtitle: [t(`plan.income.types.${i.type}`), i.payDay ? t('plan.payDayLabel', { day: i.payDay }) : t('plan.noFixedDay')].join(' · '),
        value: money(i.amountMinor, i.currency),
      }));
    case 'bills':
      return plan.bills.map((b) => ({
        id: b.id,
        icon: 'receipt',
        title: b.name,
        subtitle: [t(`plan.bill.frequencies.${b.frequency}`), t('plan.dueDay', { day: b.dueDay }), b.isActive ? null : t('plan.inactive')]
          .filter(Boolean)
          .join(' · '),
        value: money(b.amountMinor, 'EGP'),
      }));
    case 'debts':
      return plan.debts.map((d) => ({
        id: d.id,
        icon: 'card',
        title: d.name,
        subtitle: [t('plan.bill.frequencies.monthly'), t('plan.dueDay', { day: d.dueDay }), t('plan.debt.left', { amount: money(d.remainingMinor, 'EGP') })].join(' · '),
        value: money(d.instalmentMinor, 'EGP'),
      }));
    case 'gameyas':
      return plan.gameyas.map((g) => ({
        id: g.id,
        icon: 'people',
        title: g.name,
        subtitle: [t('plan.bill.frequencies.monthly'), t('plan.gameya.payout', { amount: money(g.monthlyMinor * g.membersCount, 'EGP'), month: g.myTurnMonth })].join(' · '),
        value: money(g.monthlyMinor, 'EGP'),
      }));
    case 'goals':
      return plan.goals.map((g) => ({
        id: g.id,
        icon: 'flag',
        title: g.name,
        subtitle: g.autoSaveMinor
          ? t('plan.goal.saving', { amount: money(g.autoSaveMinor, 'EGP') })
          : t(`plan.goal.types.${g.type}`),
        value: money(g.targetMinor, 'EGP'),
      }));
    case 'sinkingFunds':
      return plan.sinkingFunds.map((f) => ({
        id: f.id,
        icon: 'calendar',
        title: f.name,
        subtitle: [
          f.repeatsYearly ? t('plan.fund.everyYear') : t('plan.fund.once'),
          shortDate(`${f.dueDate}T12:00:00`),
          f.isActive ? null : t('plan.inactive'),
        ]
          .filter(Boolean)
          .join(' · '),
        value: money(f.amountMinor, 'EGP'),
      }));
  }
}

type Props = { kind: PlanKind; plan: Plan; showTitle?: boolean };

/** A titled list of one plan part with an "Add" button. Rows open the editor. */
export function PlanSection({ kind, plan, showTitle = true }: Props) {
  const { t } = useTranslation();
  const rows = useRows(kind, plan);
  return (
    <View style={styles.section}>
      {showTitle ? (
        <AppText variant="subtitle" accessibilityRole="header">
          {t(`plan.sections.${kind}`)}
        </AppText>
      ) : null}
      {rows.length === 0 ? (
        <AppText variant="caption" color="textMuted">
          {t('plan.empty')}
        </AppText>
      ) : null}
      {rows.map((row) => (
        <ListRow
          key={row.id}
          icon={row.icon}
          title={row.title}
          subtitle={row.subtitle}
          value={row.value}
          onPress={() => router.push({ pathname: '/plan/[kind]/[id]', params: { kind, id: row.id } })}
        />
      ))}
      <Button
        variant="secondary"
        label={t(`plan.addTitles.${kind}`)}
        onPress={() => router.push({ pathname: '/plan/[kind]/[id]', params: { kind, id: 'new' } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing(2) } });
