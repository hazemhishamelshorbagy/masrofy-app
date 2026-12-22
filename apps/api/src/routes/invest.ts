import { investProfileInputSchema } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { InvestService } from '../services/invest-service';

const compareQuery = z.object({ rateBps: z.coerce.number().int().min(1).max(10_000), termMonths: z.coerce.number().int().min(1).max(120) });

const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/** GET/PUT /invest/profile · GET /invest/safe-to-invest · GET /invest/track-record · GET /invest/prices */
export function investRouter(invest: InvestService): Router {
  const router = Router();
  router.get('/profile', async (req, res) => {
    res.json(await invest.profile(userOf(req)));
  });
  router.put('/profile', async (req, res) => {
    res.json({ profile: await invest.saveProfile(userOf(req), parseBody(investProfileInputSchema, req.body)) });
  });
  router.get('/safe-to-invest', async (req, res) => {
    res.json({ safeToInvest: await invest.safeToInvest(userOf(req)) });
  });
  router.get('/track-record', async (_req, res) => {
    res.json({ trackRecord: await invest.trackRecord() });
  });
  router.get('/compare-certificate', async (req, res) => {
    const q = parseBody(compareQuery, req.query);
    res.json({ comparison: await invest.compareCertificate(userOf(req), q.rateBps, q.termMonths) });
  });
  router.get('/prices', async (_req, res) => {
    res.json(await invest.latestPrices());
  });
  return router;
}
