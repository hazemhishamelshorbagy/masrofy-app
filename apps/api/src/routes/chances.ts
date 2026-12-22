import { ASSET_CLASSES } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { ChancesService } from '../services/chances-service';

const idParam = z.object({ id: z.string().min(1).max(200) });
const typeQuery = z.object({ type: z.enum(['all', 'personal', ...ASSET_CLASSES]).default('all') });
const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/** GET /chances[?type=] · POST /chances/:id/dismiss · DELETE /chances/dismissed */
export function chancesRouter(chances: ChancesService): Router {
  const router = Router();
  /** ?type=all (default) | personal | gold | fx | … : one kind of chance only. */
  router.get('/', async (req, res) => {
    const { type } = parseBody(typeQuery, req.query);
    const c = await chances.overview(userOf(req));
    if (type === 'personal') c.market = [];
    else if (type !== 'all') {
      c.chances = [];
      c.market = c.market.filter((m) => m.asset.class === type);
    }
    res.json({ chances: c });
  });
  router.post('/:id/dismiss', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await chances.dismiss(userOf(req), id);
    res.status(204).end();
  });
  router.delete('/dismissed', async (req, res) => {
    await chances.restoreAll(userOf(req));
    res.status(204).end();
  });
  return router;
}
