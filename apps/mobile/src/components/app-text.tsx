import { StyleSheet, Text, type TextProps } from 'react-native';

import { type ColorTokens, textVariants, type TextVariant, useTheme } from '@/theme';

import { useOnGradient } from './gradient-card';

type Props = TextProps & {
  variant?: TextVariant;
  color?: keyof ColorTokens;
};

/** All text in the app goes through this, so fonts and colors stay consistent. */
export function AppText({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const { colors } = useTheme();
  // On the purple gradient card every text is white: the words say what is good or bad, not the color.
  const onGradient = useOnGradient();
  return <Text {...rest} style={[styles.base, textVariants[variant], { color: onGradient ? colors.onPrimary : colors[color] }, style]} />;
}

const styles = StyleSheet.create({
  // 'auto' follows the text direction, so Arabic aligns right automatically.
  base: { textAlign: 'auto', writingDirection: 'auto' },
});
