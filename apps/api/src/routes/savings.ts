import { contributionInputSchema, debtPaymentInputSchema } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { DebtPaymentService } from '../services/debt-payment-service';
import type { PotKind, SavingsService } from '../services/savings-service';

const idParam = z.object({ id: z.uuid() });
const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/** GET /savings — goals and funds with progress, reserves and the inflation view. */
export function savingsRouter(savings: SavingsService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json({ savings: await savings.overview(userOf(req)) });
  });
  return router;
}

/** GET /:id/entries · POST /:id/contributions — mounted on /goals and /sinking-funds before their CRUD. */
export function potRouter(savings: SavingsService, kind: PotKind): Router {
  const router = Router();
  router.get('/:id/entries', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.json({ entries: await savings.entries(userOf(req), kind, id) });
  });
  router.post('/:id/contributions', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    const input = parseBody(contributionInputSchema, req.body);
    res.status(201).json({ contribution: await savings.contribute(userOf(req), kind, id, input) });
  });
  return router;
}

/** DELETE /contributions/:id */
export function contributionsRouter(savings: SavingsService): Router {
  const router = Router();
  router.delete('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await savings.removeContribution(userOf(req), id);
    res.status(204).end();
  });
  return router;
}

/** GET|POST /debts/:id/payments — mounted on /debts before its CRUD. */
export function debtPaymentsRouter(payments: DebtPaymentService): Router {
  const router = Router();
  router.get('/:id/payments', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.json({ payments: await payments.list(userOf(req), id) });
  });
  router.post('/:id/payments', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.status(201).json(await payments.create(userOf(req), id, parseBody(debtPaymentInputSchema, req.body)));
  });
  return router;
}

/** DELETE /debt-payments/:id (undo a payment). */
export function debtPaymentRouter(payments: DebtPaymentService): Router {
  const router = Router();
  router.delete('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await payments.remove(userOf(req), id);
    res.status(204).end();
  });
  return router;
}
