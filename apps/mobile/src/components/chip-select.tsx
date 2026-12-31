import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { radius, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { AppText } from './app-text';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label?: string;
  options: Option<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
};

/** A row of tappable choices (account, category, type…). Scrolls sideways when there are many. */
export function ChipSelect<T extends string>({ label, options, value, onChange, error }: Props<T>) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      {label ? (
        <AppText variant="label" color="textMuted">
          {label}
        </AppText>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? colors.primary : colors.surfaceMuted,
                  borderColor: selected ? colors.primary : colors.surfaceMuted,
                },
              ]}>
              <AppText variant="label" color={selected ? 'onPrimary' : 'textMuted'}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing(1.5) },
  row: { gap: spacing(2), paddingVertical: spacing(0.5) },
  chip: {
    minHeight: TOUCH_TARGET - 4,
    paddingHorizontal: spacing(4),
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
