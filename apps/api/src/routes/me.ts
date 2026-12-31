import { deleteAccountSchema, EXPORT_FORMATS, updateMeSchema } from '@masrofy/shared';
import { Router } from 'express';
import { z } from 'zod';

import { unauthorized } from '../lib/errors';
import { limitRequests } from '../lib/rate-limit';
import { parseBody } from '../middleware/validate';
import type { AuthService } from '../services/auth-service';
import type { MyDataService } from '../services/my-data-service';

const exportQuery = z.object({ format: z.enum(EXPORT_FORMATS).default('json') });

/** GET/PATCH /me · GET /me/export?format=json|csv · POST /me/delete */
export function meRouter(auth: AuthService, myData: MyDataService, clock: () => Date, relaxed = false): Router {
  const router = Router();
  // Exports read every table; deleting checks the password: both get tight limits per user.
  const exportLimit = limitRequests({ minutes: 15, limit: 10, relaxed });
  const deleteLimit = limitRequests({ minutes: 15, limit: 5, relaxed });
  const userOf = (req: { userId?: string }) => {
    if (!req.userId) throw unauthorized();
    return req.userId;
  };
  router.get('/', async (req, res) => {
    res.json({ user: await auth.getUser(userOf(req)) });
  });
  router.patch('/', async (req, res) => {
    res.json({ user: await auth.updateMe(userOf(req), parseBody(updateMeSchema, req.body)) });
  });
  router.get('/export', exportLimit, async (req, res) => {
    const userId = userOf(req);
    const { format } = parseBody(exportQuery, req.query);
    const name = `masrofy-${clock().toISOString().slice(0, 10)}`;
    res.set('Cache-Control', 'no-store');
    if (format === 'csv') {
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="${name}-transactions.csv"`);
      res.send(await myData.exportCsv(userId));
      return;
    }
    res.set('Content-Disposition', `attachment; filename="${name}.json"`);
    res.json(await myData.exportJson(userId));
  });
  /** POST rather than DELETE: it carries a body (email + password), which some clients drop on DELETE. */
  router.post('/delete', deleteLimit, async (req, res) => {
    await myData.deleteAccount(userOf(req), parseBody(deleteAccountSchema, req.body));
    res.status(204).end();
  });
  return router;
}
