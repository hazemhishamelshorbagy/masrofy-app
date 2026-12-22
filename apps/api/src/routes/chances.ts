import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { ChancesService } from '../services/chances-service';

const idParam = z.object({ id: z.string().min(1).max(200) });
const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/** GET /chances · POST /chances/:id/dismiss · DELETE /chances/dismissed */
export function chancesRouter(chances: ChancesService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json({ chances: await chances.overview(userOf(req)) });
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
