import type { Chance } from '@masrofy/shared';
import type { Href } from 'expo-router';

/** Where a chance's button goes. */
export function chanceHref(chance: Chance): Href {
  switch (chance.action) {
    case 'new_emergency_goal':
      return { pathname: '/plan/[kind]/[id]', params: { kind: 'goals', id: 'new', goalType: 'emergency', target: String(chance.amountMinor) } };
    case 'zakat':
      return '/zakat';
    case 'goal':
      return chance.refId ? { pathname: '/savings/[kind]/[id]', params: { kind: 'goal', id: chance.refId } } : '/goals';
    case 'debt':
      return chance.refId ? { pathname: '/debts/[id]', params: { id: chance.refId } } : '/plan';
    case 'spending':
      return '/spending';
    case 'subscriptions':
      return '/subscriptions';
    case 'plan':
      return '/plan';
    case 'goals':
      return '/goals';
  }
}

/** Icon for each kind of chance. */
export const CHANCE_ICONS = {
  emergency_fund: 'umbrella',
  zakat_due: 'moon',
  gameya_turn: 'people',
  overspend: 'speedometer',
  debt_extra: 'trending-down',
  budget_surplus: 'sparkles',
  idle_cash: 'cash',
  bill_increase: 'flash',
  duplicate_subscriptions: 'copy',
} as const;
