import {
  billInputSchema,
  debtInputSchema,
  gameyaInputSchema,
  goalInputSchema,
  incomeSourceInputSchema,
  sinkingFundInputSchema,
} from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import type { PlanService, Resource } from '../services/plan-service';

const idParam = z.object({ id: z.uuid() });

/** GET / · POST / · PUT /:id (replace) · DELETE /:id — for one part of the plan. */
export function resourceRouter<Input, Dto>(resource: Resource<Input, Dto>, schema: z.ZodType<Input>, key: string): Router {
  const router = Router();
  const userOf = (req: { userId?: string }) => {
    if (!req.userId) throw unauthorized();
    return req.userId;
  };

  router.get('/', async (req, res) => {
    res.json({ [key]: await resource.list(userOf(req)) });
  });
  router.post('/', async (req, res) => {
    res.status(201).json({ item: await resource.create(userOf(req), parseBody(schema, req.body)) });
  });
  router.put('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    res.json({ item: await resource.replace(userOf(req), id, parseBody(schema, req.body)) });
  });
  router.delete('/:id', async (req, res) => {
    const { id } = parseBody(idParam, req.params);
    await resource.remove(userOf(req), id);
    res.status(204).end();
  });
  return router;
}

export function planRouters(plan: PlanService) {
  return {
    incomes: resourceRouter(plan.incomes, incomeSourceInputSchema, 'incomes'),
    bills: resourceRouter(plan.bills, billInputSchema, 'bills'),
    debts: resourceRouter(plan.debts, debtInputSchema, 'debts'),
    gameyas: resourceRouter(plan.gameyas, gameyaInputSchema, 'gameyas'),
    goals: resourceRouter(plan.goals, goalInputSchema, 'goals'),
    sinkingFunds: resourceRouter(plan.sinkingFunds, sinkingFundInputSchema, 'sinkingFunds'),
  };
}

/** GET /plan: everything at once (for the plan screen and onboarding). */
export function planRouter(plan: PlanService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    if (!req.userId) throw unauthorized();
    res.json({ plan: await plan.all(req.userId) });
  });
  return router;
}
