import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { type ColorTokens, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  /** 0–100. */
  percent: number;
  size?: number;
  color?: keyof ColorTokens;
  /** What the ring means, for screen readers ("68% of this cycle's money spent"). */
  label: string;
};

/** A thin progress ring with the percent in the middle. */
export function Ring({ percent, size = 84, color = 'text', label }: Props) {
  const { colors } = useTheme();
  const stroke = 6;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const value = Math.min(100, Math.max(0, percent));

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceMuted} strokeWidth={stroke} fill="none" />
        {value > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors[color]}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${(value / 100) * length} ${length}`}
            // Start at the top and go clockwise.
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.center}>
          <AppText variant="amount">{`${Math.round(value)}%`}</AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
