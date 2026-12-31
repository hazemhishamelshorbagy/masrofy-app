import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const message = { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' } };

/**
 * At most `limit` requests every `minutes` minutes, counted per signed-in user (or per IP address
 * before signing in). Tests run hundreds of requests, so they get room (`relaxed`).
 */
export function limitRequests(opts: { minutes: number; limit: number; relaxed?: boolean }): RequestHandler {
  return rateLimit({
    windowMs: opts.minutes * 60 * 1000,
    limit: opts.relaxed ? opts.limit * 1000 : opts.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => req.userId ?? ipKeyGenerator(req.ip ?? ''),
    message,
  });
}
