import { Router } from 'express';

import type { PrismaClient } from '../lib/prisma';

/** GET /health — is the server up, and can it reach the database? */
export function healthRouter(prisma: PrismaClient): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'ok' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'down' });
    }
  });
  return router;
}
