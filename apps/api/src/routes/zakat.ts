import { zakatAssetInputSchema, zakatPaymentInputSchema, zakatProfileInputSchema } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { ZakatService } from '../services/zakat-service';
import { resourceRouter } from './plan';

const idParam = z.object({ id: z.uuid() });
const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/**
 * GET /zakat · PUT /zakat/profile · CRUD /zakat/assets · POST /zakat/payments · DELETE /zakat/payments/:id
 */
export function zakatRouter(zakat: ZakatService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json({ zakat: await zakat.overview(userOf(req)) });
  });
  router.put('/profile', async (req, res) => {
    res.json({ profile: await zakat.saveProfile(userOf(req), parseBody(zakatProfileInputSchema, req.body)) });
  });
  router.use('/assets', resourceRouter(zakat.assets, zakatAssetInputSchema, 'assets'));
  router.post('/payments', async (req, res) => {
    res.status(201).json({ payment: await zakat.pay(userOf(req), parseBody(zakatPaymentInputSchema, req.body)) });
  });
  router.delete('/payments/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await zakat.removePayment(userOf(req), id);
    res.status(204).end();
  });
  return router;
}
