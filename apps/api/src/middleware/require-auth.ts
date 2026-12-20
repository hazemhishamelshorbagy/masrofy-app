import type { RequestHandler } from 'express';

import { unauthorized } from '../lib/errors';
import { verifyAccessToken } from '../lib/tokens';

declare module 'express-serve-static-core' {
  interface Request {
    userId?: string;
  }
}

/** Lets the request through only with a valid "Authorization: Bearer <access token>" header. */
export function requireAuth(secret: string): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    const userId = scheme === 'Bearer' && token ? verifyAccessToken(token, secret) : null;
    if (!userId) {
      next(unauthorized());
      return;
    }
    req.userId = userId;
    next();
  };
}
