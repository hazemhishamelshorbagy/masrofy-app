import { completeOnboardingSchema } from '@masrofy/shared';
import { Router } from 'express';

import { unauthorized } from '../lib/errors';
import { parseBody } from '../middleware/validate';
import { toUserDto } from '../services/auth-service';
import type { DashboardService } from '../services/dashboard-service';

export function dashboardRouter(dashboard: DashboardService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    if (!req.userId) throw unauthorized();
    res.json({ dashboard: await dashboard.get(req.userId) });
  });
  return router;
}

export function onboardingRouter(dashboard: DashboardService): Router {
  const router = Router();
  router.post('/complete', async (req, res) => {
    if (!req.userId) throw unauthorized();
    const { cashBalanceMinor } = parseBody(completeOnboardingSchema, req.body);
    const user = await dashboard.completeOnboarding(req.userId, cashBalanceMinor);
    res.json({ user: toUserDto(user) });
  });
  return router;
}
