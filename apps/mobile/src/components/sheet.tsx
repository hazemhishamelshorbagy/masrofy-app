import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

/**
 * The white sheet that rises over the lavender page (the soft-gradient look). Put it last inside
 * <Screen>: it reaches the screen's edges and bottom, and its children are spaced like a screen.
 */
export function Sheet({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.surface, shadowColor: colors.shadow }]}>
      <View style={[styles.handle, { backgroundColor: colors.border }]} importantForAccessibility="no" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flexGrow: 1,
    // Cancel the screen's own padding so the sheet runs edge to edge and to the bottom.
    marginHorizontal: -spacing(5),
    marginBottom: -spacing(5),
    paddingHorizontal: spacing(5),
    paddingTop: spacing(2.5),
    paddingBottom: spacing(5),
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    gap: spacing(4),
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center' },
});
