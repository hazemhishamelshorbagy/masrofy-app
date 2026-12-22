import type { Chance } from '@masrofy/shared';
import type { TFunction } from 'i18next';

import { monthLabel } from '@/features/analytics/month';
import { money, shortDate } from '@/lib/format';

type Ctx = { t: TFunction; currency: string; categoryName: (id: string) => string };

/** Text values: amounts formatted, rates as "24%", dates and months as words, category ids as names. */
export function chanceValues(chance: Chance, { t, currency, categoryName }: Ctx): Record<string, string | number> {
  const out: Record<string, string | number> = { amount: money(chance.amountMinor, currency) };
  for (const [key, value] of Object.entries(chance.params)) {
    if (key.endsWith('Minor')) out[key.slice(0, -5)] = money(Number(value), currency);
    else if (key.endsWith('Bps')) out[key.slice(0, -3)] = `${Number(value) / 100}%`;
    else if (key === 'dueDate') out.date = shortDate(`${String(value)}T12:00:00`);
    else if (key === 'month') out.month = monthLabel(String(value));
    else if (key === 'categoryId') out.category = categoryName(String(value));
    else if (key === 'templateId') out.kind = t(`chances.templates.${String(value)}`);
    else out[key] = value;
  }
  return out;
}

/** Title, body and button label of a chance card. */
export function chanceText(chance: Chance, ctx: Ctx) {
  const { t } = ctx;
  const v = chanceValues(chance, ctx);
  const k = `chances.kinds.${chance.kind}`;
  switch (chance.kind) {
    case 'gameya_turn':
      return { title: t(`${k}.title_${String(v.when)}`, v), body: t(`${k}.body`, v), action: t(`${k}.action`) };
    case 'zakat_due':
      return {
        title: Number(v.days) === 0 ? t(`${k}.today`) : t(`${k}.title`, { ...v, count: Number(v.days) }),
        body: t(`${k}.body`, v),
        action: t(`${k}.action`),
      };
    case 'debt_extra':
      return { title: t(`${k}.title`, v), body: t(`${k}.body`, { ...v, count: Number(v.months) }), action: t(`${k}.action`) };
    case 'overspend':
      return { title: t(`${k}.title`, v), body: t(v.over ? `${k}.bodyOver` : `${k}.body`, v), action: t(`${k}.action`) };
    case 'budget_surplus':
      return {
        title: t(`${k}.title`, v),
        body: t(v.goal ? `${k}.bodyGoal` : `${k}.body`, v),
        action: v.goal ? t(`${k}.actionGoal`, v) : t(`${k}.action`),
      };
    case 'idle_cash':
      return {
        title: t(`${k}.title`, v),
        body: [t(`${k}.body`, v), v.loss ? t(`${k}.inflation`, v) : null, t(`${k}.options`)].filter(Boolean).join(' '),
        action: t(`${k}.action`),
      };
    default:
      return { title: t(`${k}.title`, v), body: t(`${k}.body`, v), action: t(`${k}.action`) };
  }
}
