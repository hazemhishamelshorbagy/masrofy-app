import { Router } from 'express';

import type { PrismaClient } from '../lib/prisma';

/** Read-only lists the app needs: currencies, default categories, bill templates. */
export function referenceRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get('/currencies', async (_req, res) => {
    res.json({ currencies: await prisma.currency.findMany({ orderBy: { code: 'asc' } }) });
  });

  router.get('/categories', async (req, res) => {
    const categories = await prisma.category.findMany({
      where: { OR: [{ userId: null }, { userId: req.userId }] },
      orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }],
    });
    res.json({ categories });
  });

  router.get('/bill-templates', async (_req, res) => {
    res.json({ billTemplates: await prisma.billTemplate.findMany({ orderBy: { sortOrder: 'asc' } }) });
  });

  return router;
}
