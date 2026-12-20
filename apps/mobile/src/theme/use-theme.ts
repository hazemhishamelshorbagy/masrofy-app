import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorTokens } from './colors';

/** Current colors for light or dark mode. Components call this instead of checking the scheme. */
export function useTheme(): { colors: ColorTokens; isDark: boolean } {
  const isDark = useColorScheme() === 'dark';
  return { colors: isDark ? darkColors : lightColors, isDark };
}
