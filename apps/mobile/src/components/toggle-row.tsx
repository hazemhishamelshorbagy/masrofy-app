import { StyleSheet, Switch, View } from 'react-native';

import { radius, softShadow, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

/** A yes/no setting: label (and hint) on one side, a switch on the other. */
export function ToggleRow({ label, hint, value, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.text}>
        <AppText variant="subtitle">{label}</AppText>
        {hint ? (
          <AppText variant="caption" color="textMuted">
            {hint}
          </AppText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.surfaceMuted }}
        thumbColor={colors.onPrimary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_TARGET + 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(3),
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(3),
    borderRadius: radius.card - 4,
    ...softShadow,
  },
  text: { flex: 1, gap: spacing(0.5) },
});
