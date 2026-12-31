import { createContext, useContext, useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { radius, useTheme } from '@/theme';

/** True inside a gradient card: text and progress bars there turn white (see AppText, ProgressBar). */
const OnGradientContext = createContext(false);
export const useOnGradient = () => useContext(OnGradientContext);

type Props = {
  children: React.ReactNode;
  /** "hero": purple → indigo, white text. "accent": yellow → orange, dark text. */
  tone?: 'hero' | 'accent';
  style?: StyleProp<ViewStyle>;
};

/**
 * A card painted with a diagonal gradient and two soft circles, like a bank card.
 * The gradient is drawn with SVG, so no extra native package is needed.
 */
export function GradientCard({ children, tone = 'hero', style }: Props) {
  const { colors } = useTheme();
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [from, to] = tone === 'hero' ? [colors.heroStart, colors.heroEnd] : [colors.accentStart, colors.accentEnd];

  return (
    <View style={[styles.card, { shadowColor: to }, style]}>
      <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
          <Circle cx="88%" cy="5%" r="90" fill="#FFFFFF" fillOpacity={0.12} />
          <Circle cx="70%" cy="115%" r="80" fill="#FFFFFF" fillOpacity={0.08} />
        </Svg>
      </View>
      <OnGradientContext.Provider value={tone === 'hero'}>{children}</OnGradientContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: 20,
    gap: 4,
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  clip: { borderRadius: radius.card, overflow: 'hidden' },
});
