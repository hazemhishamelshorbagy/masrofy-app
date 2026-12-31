import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { radius, softShadow, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
};

export function Button({ label, onPress, variant = 'primary', loading = false, disabled = false, icon }: Props) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;
  const background =
    variant === 'primary' ? colors.primary : variant === 'secondary' ? colors.surface : 'transparent';
  const textColor = variant === 'primary' ? 'onPrimary' : 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: background, opacity: isDisabled ? 0.6 : pressed ? 0.85 : 1 },
        variant === 'primary' && !isDisabled && { ...softShadow, shadowColor: colors.primary, shadowOpacity: 0.25 },
        variant === 'secondary' && softShadow,
      ]}>
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.onPrimary : colors.primary} />
      ) : (
        <View style={styles.content}>
          {icon}
          <AppText variant="subtitle" color={textColor}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH_TARGET + 8,
    borderRadius: radius.button,
    paddingHorizontal: spacing(5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
});
