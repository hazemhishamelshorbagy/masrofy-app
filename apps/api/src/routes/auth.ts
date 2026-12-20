import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { googleLoginSchema, loginSchema, refreshSchema, registerSchema } from '@masrofy/shared';

import { parseBody } from '../middleware/validate';
import type { AuthService } from '../services/auth-service';

type Options = { auth: AuthService; rateLimitPerWindow: number };

export function authRouter({ auth, rateLimitPerWindow }: Options): Router {
  const router = Router();

  // Slow down password guessing: max N attempts per IP every 15 minutes.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: rateLimitPerWindow,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' } },
  });

  router.post('/register', limiter, async (req, res) => {
    res.status(201).json(await auth.register(parseBody(registerSchema, req.body)));
  });

  router.post('/login', limiter, async (req, res) => {
    res.json(await auth.login(parseBody(loginSchema, req.body)));
  });

  router.post('/google', limiter, async (req, res) => {
    const { idToken } = parseBody(googleLoginSchema, req.body);
    res.json(await auth.loginWithGoogle(idToken));
  });

  router.post('/refresh', async (req, res) => {
    const { refreshToken } = parseBody(refreshSchema, req.body);
    res.json(await auth.refresh(refreshToken));
  });

  router.post('/logout', async (req, res) => {
    const { refreshToken } = parseBody(refreshSchema, req.body);
    await auth.logout(refreshToken);
    res.status(204).end();
  });

  return router;
}
