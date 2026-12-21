import { Router } from 'express';
import { z } from 'zod';

import { transactionInputSchema, transactionQuerySchema } from '@masrofy/shared';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { TransactionService } from '../services/transaction-service';

const idParam = z.object({ id: z.uuid() });

export function transactionsRouter(transactions: TransactionService): Router {
  const router = Router();
  const userOf = (req: { userId?: string }) => {
    if (!req.userId) throw unauthorized();
    return req.userId;
  };

  router.get('/', async (req, res) => {
    res.json(await transactions.list(userOf(req), parseBody(transactionQuerySchema, req.query)));
  });

  router.post('/', async (req, res) => {
    const input = parseBody(transactionInputSchema, req.body);
    res.status(201).json({ transaction: await transactions.create(userOf(req), input) });
  });

  router.get('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.json({ transaction: await transactions.get(userOf(req), id) });
  });

  router.put('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    const input = parseBody(transactionInputSchema, req.body);
    res.json({ transaction: await transactions.replace(userOf(req), id, input) });
  });

  router.delete('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await transactions.remove(userOf(req), id);
    res.status(204).end();
  });

  return router;
}
