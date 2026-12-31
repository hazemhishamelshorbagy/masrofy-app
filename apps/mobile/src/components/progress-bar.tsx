import { StyleSheet, View } from 'react-native';

import { type ColorTokens, radius, useTheme } from '@/theme';

import { useOnGradient } from './gradient-card';

/** A thin bar showing how far along something is (0–100). The words next to it say the numbers. */
export function ProgressBar({ percent, color = 'primary' }: { percent: number; color?: keyof ColorTokens }) {
  const { colors } = useTheme();
  const onGradient = useOnGradient();
  const width = Math.min(100, Math.max(0, percent));
  return (
    <View
      style={[styles.track, { backgroundColor: onGradient ? 'rgba(255,255,255,0.25)' : colors.surfaceMuted }]}
      importantForAccessibility="no-hide-descendants">
      {width > 0 ? (
        <View style={[styles.fill, { width: `${Math.max(2, width)}%`, backgroundColor: onGradient ? colors.onPrimary : colors[color] }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
});
