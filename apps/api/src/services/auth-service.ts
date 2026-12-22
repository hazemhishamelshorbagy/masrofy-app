import { randomUUID } from 'node:crypto';

import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  TokenPair,
  UpdateMeInput,
  User as UserDto,
} from '@masrofy/shared';

import type { Env } from '../config/env';
import type { User } from '../generated/prisma/client';
import { AppError, unauthorized } from '../lib/errors';
import type { GoogleVerifier } from '../lib/google';
import { toNumberOrNull } from '../lib/money';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../lib/password';
import type { PrismaClient } from '../lib/prisma';
import { generateRefreshToken, hashToken, signAccessToken } from '../lib/tokens';

type Deps = {
  prisma: PrismaClient;
  env: Pick<Env, 'JWT_ACCESS_SECRET' | 'ACCESS_TOKEN_TTL_SECONDS' | 'REFRESH_TOKEN_TTL_DAYS'>;
  googleVerifier: GoogleVerifier | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    baseCurrency: user.baseCurrency,
    hasPassword: user.passwordHash !== null,
    hasGoogle: user.googleSub !== null,
    onboardedAt: user.onboardedAt?.toISOString() ?? null,
    safeToSpendFloorMinor: toNumberOrNull(user.safeToSpendFloorMinor),
    inflationRateBps: user.inflationRateBps,
    faithLayerEnabled: user.faithLayerEnabled,
    createdAt: user.createdAt.toISOString(),
  };
}

export function createAuthService({ prisma, env, googleVerifier }: Deps) {
  /** Make a new access token + refresh token. familyId groups the refresh tokens of one login. */
  async function issueTokens(userId: string, familyId: string = randomUUID()): Promise<TokenPair> {
    const refreshToken = generateRefreshToken();
    await prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
      },
    });
    const accessToken = signAccessToken(userId, env.JWT_ACCESS_SECRET, env.ACCESS_TOKEN_TTL_SECONDS);
    return { accessToken, refreshToken };
  }

  async function withTokens(user: User): Promise<AuthResponse> {
    return { user: toUserDto(user), ...(await issueTokens(user.id)) };
  }

  return {
    async register(input: RegisterInput): Promise<AuthResponse> {
      const existing = await prisma.user.findUnique({ where: { email: input.email } });
      if (existing) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');

      const user = await prisma.user.create({
        data: { email: input.email, name: input.name, passwordHash: await hashPassword(input.password) },
      });
      return withTokens(user);
    },

    async login(input: LoginInput): Promise<AuthResponse> {
      const user = await prisma.user.findUnique({ where: { email: input.email } });
      // Always run bcrypt, so a wrong email takes as long as a wrong password (no hints for attackers).
      const ok = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !user.passwordHash || !ok) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
      }
      return withTokens(user);
    },

    async loginWithGoogle(idToken: string): Promise<AuthResponse> {
      if (!googleVerifier) throw new AppError(501, 'GOOGLE_DISABLED', 'Google sign-in is not configured');
      const profile = await googleVerifier(idToken);
      if (!profile) throw unauthorized('Google sign-in failed');

      const bySub = await prisma.user.findUnique({ where: { googleSub: profile.sub } });
      if (bySub) return withTokens(bySub);

      // Google confirmed this email, so it is safe to link it to an existing email account.
      const byEmail = await prisma.user.findUnique({ where: { email: profile.email } });
      if (byEmail) {
        const linked = await prisma.user.update({ where: { id: byEmail.id }, data: { googleSub: profile.sub } });
        return withTokens(linked);
      }

      const created = await prisma.user.create({
        data: { email: profile.email, name: profile.name, googleSub: profile.sub },
      });
      return withTokens(created);
    },

    /** Swap a refresh token for a new pair. The old one stops working (rotation). */
    async refresh(refreshToken: string): Promise<TokenPair> {
      const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
      if (!stored) throw unauthorized('Invalid refresh token');

      if (stored.revokedAt) {
        // A used token came back: someone may have stolen it. Sign out that whole login.
        await prisma.refreshToken.updateMany({
          where: { familyId: stored.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        throw unauthorized('Refresh token was already used');
      }
      if (stored.expiresAt.getTime() <= Date.now()) throw unauthorized('Refresh token expired');

      // Only one request can win the swap, even if two arrive at the same time.
      const { count } = await prisma.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) throw unauthorized('Refresh token was already used');

      return issueTokens(stored.userId, stored.familyId);
    },

    async logout(refreshToken: string): Promise<void> {
      const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
      if (!stored) return;
      await prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    async getUser(userId: string): Promise<UserDto> {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw unauthorized();
      return toUserDto(user);
    },

    async updateMe(userId: string, input: UpdateMeInput): Promise<UserDto> {
      const user = await prisma.user.update({
        where: { id: userId },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.safeToSpendFloorMinor !== undefined && {
            safeToSpendFloorMinor: input.safeToSpendFloorMinor === null ? null : BigInt(input.safeToSpendFloorMinor),
          }),
          ...(input.inflationRateBps !== undefined && { inflationRateBps: input.inflationRateBps }),
          ...(input.faithLayerEnabled !== undefined && { faithLayerEnabled: input.faithLayerEnabled }),
        },
      });
      return toUserDto(user);
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
