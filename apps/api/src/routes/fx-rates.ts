import { Router } from 'express';
import { z } from 'zod';

import { CURRENCY_CODES, fxRateInputSchema } from '@masrofy/shared';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { FxService } from '../services/fx-service';

const currency = z.enum(CURRENCY_CODES as [string, ...string[]]);
const listQuery = z.object({ base: currency.optional(), quote: currency.optional() });

export function fxRatesRouter(fx: FxService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    if (!req.userId) throw unauthorized();
    const { base, quote } = parseBody(listQuery, req.query);
    res.json({ rates: await fx.list(req.userId, base, quote) });
  });

  router.post('/', async (req, res) => {
    if (!req.userId) throw unauthorized();
    const input = parseBody(fxRateInputSchema, req.body);
    if (input.base === input.quote) {
      res.status(400).json({ error: { code: 'SAME_CURRENCY', message: 'Choose two different currencies' } });
      return;
    }
    res.status(201).json({ rate: await fx.saveManualRate(req.userId, input) });
  });

  return router;
}
