/** 4px grid: spacing(4) = 16. */
export const spacing = (steps: number) => steps * 4;

export const radius = { bar: 3, button: 12, card: 16, pill: 999 } as const;

/** Minimum touch target (accessibility). */
export const TOUCH_TARGET = 44;
