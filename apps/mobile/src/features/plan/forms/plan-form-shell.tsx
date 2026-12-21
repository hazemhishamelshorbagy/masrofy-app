import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

type Props = {
  children: React.ReactNode;
  saving: boolean;
  error?: string;
  onSubmit: () => void;
  onDelete?: () => void;
};

/** Fields, then the error message, Save, and (when editing) Delete. Shared by the plan forms. */
export function PlanFormShell({ children, saving, error, onSubmit, onDelete }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.form}>
      {children}
      {error ? (
        <AppText color="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <Button label={t('common.save')} loading={saving} onPress={onSubmit} />
      {onDelete ? <Button variant="ghost" label={t('common.delete')} onPress={onDelete} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing(4) } });
