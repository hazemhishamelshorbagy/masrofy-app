import { z } from 'zod';

import { CURRENCY_CODES } from './currencies';

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** At least 8 chars, with at least one letter and one digit. */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const googleLoginSchema = z.object({ idToken: z.string().min(10) });
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;

export const refreshSchema = z.object({ refreshToken: z.string().min(10) });
export type RefreshInput = z.infer<typeof refreshSchema>;

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  baseCurrency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  hasPassword: z.boolean(),
  hasGoogle: z.boolean(),
  /** Null until onboarding is finished. */
  onboardedAt: z.string().nullable(),
  safeToSpendFloorMinor: z.number().nullable(),
  inflationRateBps: z.number().nullable(),
  /** Zakat & giving features on (opt-in). */
  faithLayerEnabled: z.boolean(),
  createdAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const authResponseSchema = z.object({
  user: userSchema,
  accessToken: z.string(),
  refreshToken: z.string(),
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const tokenPairSchema = authResponseSchema.pick({ accessToken: true, refreshToken: true });
export type TokenPair = z.infer<typeof tokenPairSchema>;

/** Shape of every error the API returns. */
export type ApiError = { error: { code: string; message: string; details?: unknown } };
