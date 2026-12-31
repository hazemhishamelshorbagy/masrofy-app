/** 4px grid: spacing(4) = 16. */
export const spacing = (steps: number) => steps * 4;

export const radius = { bar: 3, button: 14, card: 20, sheet: 28, pill: 999 } as const;

/** The soft lavender shadow under white cards. Works on iOS, Android (elevation) and web. */
export const softShadow = {
  shadowColor: '#4B3FD1',
  shadowOpacity: 0.08,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 2,
} as const;

/** Minimum touch target (accessibility). */
export const TOUCH_TARGET = 44;
