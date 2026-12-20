/**
 * Fills the reference tables: currencies, default categories, Egyptian bill templates.
 * Safe to run many times (upsert): run with `npm run db:seed`.
 */
import { CURRENCIES } from '@masrofy/shared';

import { createPrismaClient } from '../src/lib/prisma';
import { BILL_TEMPLATES } from '../src/seed-data/bill-templates';
import { DEFAULT_CATEGORIES } from '../src/seed-data/categories';

const prisma = createPrismaClient();

async function main() {
  for (const [code, info] of Object.entries(CURRENCIES)) {
    await prisma.currency.upsert({
      where: { code },
      create: { code, minorDigits: info.minorDigits, name: info.name },
      update: { minorDigits: info.minorDigits, name: info.name },
    });
  }

  for (const [index, c] of DEFAULT_CATEGORIES.entries()) {
    const data = { name: c.name, icon: c.icon, color: c.color, kind: c.kind, sortOrder: index };
    await prisma.category.upsert({ where: { id: c.id }, create: { id: c.id, ...data }, update: data });
  }

  for (const [index, t] of BILL_TEMPLATES.entries()) {
    const { id, ...rest } = t;
    const data = { ...rest, sortOrder: index };
    await prisma.billTemplate.upsert({ where: { id }, create: { id, ...data }, update: data });
  }

  console.info(
    `Seeded ${Object.keys(CURRENCIES).length} currencies, ${DEFAULT_CATEGORIES.length} categories, ${BILL_TEMPLATES.length} bill templates.`,
  );
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
