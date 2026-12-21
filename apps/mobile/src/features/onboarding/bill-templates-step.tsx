import type { Plan } from '@masrofy/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ListRow } from '@/components/list-row';
import { useBillTemplates } from '@/features/plan/api';
import { PlanSection } from '@/features/plan/plan-section';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

type IconName = React.ComponentProps<typeof ListRow>['icon'];

/** Egyptian bill templates the user hasn't added yet, then the bills they added. */
export function BillTemplatesStep({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const { data: templates = [] } = useBillTemplates();
  const added = new Set(plan.bills.map((b) => b.templateId));
  const remaining = templates.filter((tpl) => !added.has(tpl.id));

  return (
    <View style={styles.box}>
      <PlanSection kind="bills" plan={plan} showTitle={false} />
      {remaining.length ? (
        <AppText variant="subtitle" accessibilityRole="header">
          {t('plan.bill.fromTemplates')}
        </AppText>
      ) : null}
      {remaining.map((tpl) => (
        <ListRow
          key={tpl.id}
          icon={tpl.icon as IconName}
          title={tpl.name}
          subtitle={t(`plan.bill.frequencies.${tpl.frequency}`)}
          value={`+ ${t('plan.add')}`}
          valueColor="primary"
          onPress={() => router.push({ pathname: '/plan/[kind]/[id]', params: { kind: 'bills', id: 'new', template: tpl.id } })}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: spacing(2) } });
