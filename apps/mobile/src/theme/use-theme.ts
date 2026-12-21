import { type ColorTokens, lightColors } from './colors';

/**
 * The app's colors. Light theme only: the app looks the same even when the phone is in dark mode.
 * Components call this instead of importing colors directly, so a theme change stays in one place.
 */
export function useTheme(): { colors: ColorTokens } {
  return { colors: lightColors };
}
