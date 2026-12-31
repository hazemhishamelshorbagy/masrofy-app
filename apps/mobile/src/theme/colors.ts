/** Brand colors from PROJECT_PLAN §9. Components use these names, never raw hex values. */
const palette = {
  brand: '#D42638',
  brandDark: '#8E1F2E',
  brandDeep: '#5A1520',
  ink: '#222222',
  green: '#16A34A',
  orange: '#D97706',
  red: '#DC2626',
  blue: '#2563EB',
  gold: '#C9A24A',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type ColorTokens = {
  primary: string;
  onPrimary: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  gold: string;
  shadow: string;
  /** Main gradient card (accounts, the add button): purple → indigo. White text on it. */
  heroStart: string;
  heroEnd: string;
  /** Second gradient card (cash): yellow → orange. Dark text on it. */
  accentStart: string;
  accentEnd: string;
  onAccent: string;
  /** The picked column behind a chart's line. */
  highlight: string;
};

/**
 * The app uses the light theme only (product decision 2026-12-21: no dark mode).
 * Look: "soft gradient" (2026-12-31): a lavender page, white cards with soft shadows,
 * purple → indigo gradient cards, smooth line charts. Text colors pass 4.5:1 on white and on the page.
 */
export const lightColors: ColorTokens = {
  primary: '#5B4BE8',
  onPrimary: palette.white,
  background: '#F3EFFF',
  surface: palette.white,
  surfaceMuted: '#F4F2FA',
  border: '#ECE8F7',
  text: '#2B2A55',
  textMuted: '#62618A',
  success: '#15803D',
  warning: '#C2410C',
  danger: palette.red,
  info: palette.blue,
  gold: palette.gold,
  shadow: '#4B3FD1',
  heroStart: '#7A5AF8',
  heroEnd: '#4C44E0',
  accentStart: '#FFC24B',
  accentEnd: '#F2783A',
  onAccent: '#3B1600',
  highlight: '#ECE7FF',
};
