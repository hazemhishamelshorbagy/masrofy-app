/** Poppins for everything (the soft-gradient look). */
export const fonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

/** Money and other numbers: Poppins SemiBold. */
export const numberFonts = {
  medium: fonts.medium,
  semibold: fonts.semibold,
} as const;

export const textVariants = {
  /** A big money number at the top of a screen. */
  hero: { fontFamily: numberFonts.semibold, fontSize: 30, lineHeight: 40 },
  /** The one number Home is about: safe to spend today. */
  display: { fontFamily: numberFonts.semibold, fontSize: 30, lineHeight: 40 },
  /** An amount in a list row. */
  amount: { fontFamily: numberFonts.semibold, fontSize: 15, lineHeight: 22 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 30 },
  subtitle: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
} as const;

export type TextVariant = keyof typeof textVariants;
