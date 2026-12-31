import { Ionicons } from '@expo/vector-icons';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { type ColorTokens, radius, softShadow, spacing, TOUCH_TARGET, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  title: string;
  subtitle?: string;
  value?: string;
  valueColor?: keyof ColorTokens;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  iconColor?: keyof ColorTokens;
  onPress?: () => void;
};

/** One tappable line in a list: icon · title/subtitle · value · chevron. */
export function ListRow({ title, subtitle, value, valueColor = 'text', icon, iconColor = 'primary', onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, subtitle, value].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceMuted : colors.surface, borderColor: colors.border },
      ]}>
      {icon ? <Ionicons name={icon} size={22} color={colors[iconColor]} /> : null}
      <View style={styles.text}>
        <AppText variant="subtitle" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="amount" color={valueColor}>
          {value}
        </AppText>
      ) : null}
      {onPress ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.textMuted}
          style={I18nManager.isRTL ? styles.flip : undefined}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_TARGET + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(3),
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(3),
    borderRadius: radius.card - 4,
    ...softShadow,
  },
  text: { flex: 1, gap: spacing(0.5) },
  flip: { transform: [{ scaleX: -1 }] },
});
