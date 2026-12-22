import { alertInputSchema } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { AlertsService } from '../services/alerts-service';

const idParam = z.object({ id: z.uuid() });
const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/** GET /alerts · POST /alerts · POST /alerts/:id/seen · POST /alerts/:id/rearm · DELETE /alerts/:id */
export function alertsRouter(alerts: AlertsService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json({ alerts: await alerts.list(userOf(req)) });
  });
  router.post('/', async (req, res) => {
    res.status(201).json({ alert: await alerts.create(userOf(req), parseBody(alertInputSchema, req.body)) });
  });
  router.post('/:id/seen', async (req, res) => {
    res.json({ alert: await alerts.seen(userOf(req), parseBody(idParam, req.params).id) });
  });
  router.post('/:id/rearm', async (req, res) => {
    res.json({ alert: await alerts.rearm(userOf(req), parseBody(idParam, req.params).id) });
  });
  router.delete('/:id', async (req, res) => {
    await alerts.remove(userOf(req), parseBody(idParam, req.params).id);
    res.status(204).end();
  });
  return router;
}
