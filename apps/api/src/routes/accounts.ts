import { Router } from 'express';
import { z } from 'zod';

import { createAccountSchema, updateAccountSchema } from '@masrofy/shared';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { AccountService } from '../services/account-service';

const idParam = z.object({ id: z.uuid() });

export function accountsRouter(accounts: AccountService): Router {
  const router = Router();
  const userOf = (req: { userId?: string }) => {
    if (!req.userId) throw unauthorized();
    return req.userId;
  };

  router.get('/', async (req, res) => {
    res.json({ accounts: await accounts.list(userOf(req), req.query.includeArchived === 'true') });
  });

  router.post('/', async (req, res) => {
    res.status(201).json({ account: await accounts.create(userOf(req), parseBody(createAccountSchema, req.body)) });
  });

  router.get('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.json({ account: await accounts.get(userOf(req), id) });
  });

  router.patch('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.json({ account: await accounts.update(userOf(req), id, parseBody(updateAccountSchema, req.body)) });
  });

  router.delete('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await accounts.remove(userOf(req), id);
    res.status(204).end();
  });

  return router;
}

export function netWorthRouter(accounts: AccountService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    if (!req.userId) throw unauthorized();
    res.json({ netWorth: await accounts.netWorth(req.userId) });
  });
  return router;
}
