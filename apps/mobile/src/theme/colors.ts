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
  heroStart: string;
  heroEnd: string;
  shadow: string;
};

/** The app uses the light theme only (product decision 2026-12-21: no dark mode). */
export const lightColors: ColorTokens = {
  primary: palette.brand,
  onPrimary: palette.white,
  background: '#F5F4F2',
  surface: palette.white,
  surfaceMuted: '#EBEAE8',
  border: '#DAD8D5',
  text: palette.ink,
  textMuted: '#6B6B6B',
  success: palette.green,
  warning: palette.orange,
  danger: palette.red,
  info: palette.blue,
  gold: palette.gold,
  heroStart: palette.brandDark,
  heroEnd: palette.brandDeep,
  shadow: palette.black,
};
