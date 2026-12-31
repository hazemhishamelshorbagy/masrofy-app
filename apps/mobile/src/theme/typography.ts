/** Inter for words. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Space Grotesk for money and other numbers: clear digits that line up. */
export const numberFonts = {
  medium: 'SpaceGrotesk_500Medium',
  semibold: 'SpaceGrotesk_600SemiBold',
} as const;

export const textVariants = {
  /** A big money number at the top of a screen. */
  hero: { fontFamily: numberFonts.semibold, fontSize: 34, lineHeight: 42, letterSpacing: -0.5 },
  /** The one number Home is about: safe to spend today. */
  display: { fontFamily: numberFonts.semibold, fontSize: 52, lineHeight: 58, letterSpacing: -1.5 },
  /** An amount in a list row. */
  amount: { fontFamily: numberFonts.semibold, fontSize: 15, lineHeight: 22 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 30 },
  subtitle: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
} as const;

export type TextVariant = keyof typeof textVariants;
