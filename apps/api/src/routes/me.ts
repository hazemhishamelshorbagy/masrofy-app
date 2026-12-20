import { Router } from 'express';

import { unauthorized } from '../lib/errors';
import type { AuthService } from '../services/auth-service';

export function meRouter(auth: AuthService): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    if (!req.userId) throw unauthorized();
    res.json({ user: await auth.getUser(req.userId) });
  });
  return router;
}
