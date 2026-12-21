import { budgetInputSchema, dateInZone, monthQuerySchema, upcomingBills } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { APP_TIME_ZONE, type Clock } from '../lib/time';
import { parseBody } from '../middleware/validate';
import type { AnalyticsService } from '../services/analytics-service';
import type { BudgetService } from '../services/budget-service';
import type { PlanService } from '../services/plan-service';

const userOf = (req: { userId?: string }) => {
  if (!req.userId) throw unauthorized();
  return req.userId;
};

/** GET /analytics/spending?month=2026-12 */
export function analyticsRouter(analytics: AnalyticsService): Router {
  const router = Router();
  router.get('/spending', async (req, res) => {
    const { month } = parseBody(monthQuerySchema, req.query);
    res.json({ analytics: await analytics.spending(userOf(req), month) });
  });
  return router;
}

/** GET /budgets/current · PUT /budgets/current */
export function budgetsRouter(budgets: BudgetService): Router {
  const router = Router();
  router.get('/current', async (req, res) => {
    res.json({ budget: await budgets.current(userOf(req)) });
  });
  router.put('/current', async (req, res) => {
    res.json({ budget: await budgets.saveCurrent(userOf(req), parseBody(budgetInputSchema, req.body)) });
  });
  return router;
}

const upcomingQuery = z.object({ days: z.coerce.number().int().min(0).max(60).default(7) });

/** GET /bills/upcoming?days=7 — mounted before the bills CRUD router. */
export function upcomingBillsRouter(plan: PlanService, clock: Clock): Router {
  const router = Router();
  router.get('/upcoming', async (req, res) => {
    const { days } = parseBody(upcomingQuery, req.query);
    const today = dateInZone(clock(), APP_TIME_ZONE);
    const bills = await plan.bills.list(userOf(req));
    res.json({
      upcoming: upcomingBills(bills, today, days).map(({ bill, dueDate, inDays }) => ({ bill, dueDate, inDays })),
    });
  });
  return router;
}
