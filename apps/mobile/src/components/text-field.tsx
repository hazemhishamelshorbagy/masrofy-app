import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { fonts, radius, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
};

export function TextField({ label, error, hint, style, ...rest }: Props) {
  const { colors } = useTheme();
  const message = error ?? hint;

  return (
    <View style={styles.container}>
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
          },
          style,
        ]}
        {...rest}
      />
      {message ? (
        <AppText variant="caption" color={error ? 'danger' : 'textMuted'} accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing(1.5) },
  input: {
    minHeight: TOUCH_TARGET + 6,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing(4),
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'auto',
  },
});
