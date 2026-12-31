import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { radius, softShadow, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

export type LinePoint = { key: string; label: string; value: number; valueText: string };

type Props = {
  points: LinePoint[];
  /** The point picked at first (e.g. the biggest day). Tapping a column picks another. */
  initialKey?: string;
  height?: number;
  /** Read by screen readers instead of the drawing. */
  summary: string;
};

/** A smooth curve through the points (Catmull-Rom turned into cubic Béziers). */
export function smoothPath(xy: { x: number; y: number }[]): string {
  if (xy.length === 0) return '';
  const first = xy[0]!;
  let d = `M${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i]!;
    const p1 = xy[i]!;
    const p2 = xy[i + 1]!;
    const p3 = xy[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * The soft-gradient chart: one column per point, a smooth line across them,
 * and the picked column tinted with its amount in a small bubble above the dot.
 */
export function LineChart({ points, initialKey, height = 150, summary }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(initialKey ?? points.at(-1)?.key);
  const gap = 6;
  const n = Math.max(1, points.length);
  const col = width > 0 ? (width - gap * (n - 1)) / n : 0;
  const max = Math.max(1, ...points.map((p) => p.value));
  // Keep the line between 20% and 85% of the height, so the bubble always fits above it.
  const xy = points.map((p, i) => ({ x: i * (col + gap) + col / 2, y: height * 0.85 - (p.value / max) * height * 0.65 }));
  const index = Math.max(0, points.findIndex((p) => p.key === picked));
  const dot = xy[index];
  const pickedPoint = points[index];

  return (
    <View style={styles.wrap}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        <View style={[StyleSheet.absoluteFill, styles.columns, { gap }]}>
          {points.map((p) => (
            <Pressable
              key={p.key}
              accessibilityLabel={`${p.label}: ${p.valueText}`}
              onPress={() => setPicked(p.key)}
              style={[
                styles.column,
                p.key === pickedPoint?.key
                  ? { backgroundColor: colors.highlight, borderBottomColor: colors.primary, borderBottomWidth: 3 }
                  : { backgroundColor: colors.surfaceMuted },
              ]}
            />
          ))}
        </View>
        {width > 0 ? (
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path d={smoothPath(xy)} stroke={colors.primary} strokeWidth={2} fill="none" />
            {dot ? <Circle cx={dot.x} cy={dot.y} r={5} fill={colors.primary} stroke={colors.surface} strokeWidth={2} /> : null}
          </Svg>
        ) : null}
        {dot && pickedPoint ? (
          <View
            pointerEvents="none"
            style={[
              styles.bubble,
              softShadow,
              { backgroundColor: colors.surface, top: Math.max(0, dot.y - 40), left: Math.min(Math.max(0, dot.x - 45), width - 90) },
            ]}>
            <AppText variant="label" numberOfLines={1} style={styles.center}>
              {pickedPoint.valueText}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={[styles.labels, { gap }]} importantForAccessibility="no-hide-descendants">
        {points.map((p) => (
          <AppText key={p.key} variant="caption" color="textMuted" style={styles.label} numberOfLines={1}>
            {p.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing(2) },
  columns: { flexDirection: 'row' },
  column: { flex: 1, borderRadius: 10 },
  bubble: { position: 'absolute', width: 90, borderRadius: radius.button - 4, paddingVertical: 4 },
  center: { textAlign: 'center' },
  labels: { flexDirection: 'row' },
  label: { flex: 1, textAlign: 'center' },
});
