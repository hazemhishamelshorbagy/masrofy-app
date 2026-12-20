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
};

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
};

export const darkColors: ColorTokens = {
  primary: '#E5475A',
  onPrimary: palette.white,
  background: '#121212',
  surface: '#1E1E1E',
  surfaceMuted: '#2A2A2A',
  border: '#3A3A3A',
  text: '#F2F2F2',
  textMuted: '#A3A3A3',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#3B82F6',
  gold: palette.gold,
  heroStart: palette.brandDark,
  heroEnd: palette.brandDeep,
};
