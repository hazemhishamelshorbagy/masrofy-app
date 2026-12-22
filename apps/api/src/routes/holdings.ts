import { holdingInputSchema } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { HoldingsService } from '../services/holdings-service';

const idParam = z.object({ id: z.uuid() });
const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/** GET /holdings (with values) · POST /holdings · PUT /holdings/:id · DELETE /holdings/:id */
export function holdingsRouter(holdings: HoldingsService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json({ holdings: await holdings.overview(userOf(req)) });
  });
  router.post('/', async (req, res) => {
    res.status(201).json({ item: await holdings.create(userOf(req), parseBody(holdingInputSchema, req.body)) });
  });
  router.put('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.json({ item: await holdings.replace(userOf(req), id, parseBody(holdingInputSchema, req.body)) });
  });
  router.delete('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await holdings.remove(userOf(req), id);
    res.status(204).end();
  });
  return router;
}
