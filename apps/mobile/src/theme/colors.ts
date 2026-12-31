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
};

/**
 * The app uses the light theme only (product decision 2026-12-21: no dark mode).
 * Look: "clean ledger" (2026-12-31): a white page, black text, hairline lines, and red kept
 * for the one number that matters and for actions.
 */
export const lightColors: ColorTokens = {
  // A little deeper than the logo red, so red text on white is easy to read (about 5.7:1).
  primary: '#C21F31',
  onPrimary: palette.white,
  background: palette.white,
  surface: palette.white,
  surfaceMuted: '#F4F4F4',
  border: '#E6E6E6',
  text: '#111111',
  textMuted: '#5F5F5F',
  success: '#15803D',
  warning: palette.orange,
  danger: palette.red,
  info: palette.blue,
  gold: palette.gold,
  shadow: palette.black,
};
