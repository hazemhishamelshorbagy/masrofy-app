import { type AssetClass, CLASS_RISK, type RiskLevel } from '@masrofy/shared';

/**
 * One plugin per asset class: what it costs to buy and sell back, how risky it is, and whether it
 * has a price series the strategies can read. Costs are a round trip, in basis points, and can be
 * overridden per asset (e.g. gold bars vs jewellery) with the asset's own cost.
 */
export type AssetPlugin = { class: AssetClass; defaultCostBps: number; risk: RiskLevel; priced: boolean };

export const ASSET_PLUGINS: Record<AssetClass, AssetPlugin> = {
  // Workmanship + dealer buy-back discount for bars and coins.
  gold: { class: 'gold', defaultCostBps: 150, risk: CLASS_RISK.gold, priced: true },
  silver: { class: 'silver', defaultCostBps: 300, risk: CLASS_RISK.silver, priced: true },
  // Bank buy/sell spread.
  fx: { class: 'fx', defaultCostBps: 100, risk: CLASS_RISK.fx, priced: true },
  // A rate, not a price: compared by yield, not by these strategies.
  certificate: { class: 'certificate', defaultCostBps: 0, risk: CLASS_RISK.certificate, priced: false },
  fund: { class: 'fund', defaultCostBps: 50, risk: CLASS_RISK.fund, priced: true },
  // Brokerage + exchange fees, both ways.
  stock: { class: 'stock', defaultCostBps: 60, risk: CLASS_RISK.stock, priced: true },
  // Trading fees both ways + spread.
  crypto: { class: 'crypto', defaultCostBps: 30, risk: CLASS_RISK.crypto, priced: true },
};

export const costOf = (asset: { class: AssetClass; costBps: number | null }) =>
  asset.costBps ?? ASSET_PLUGINS[asset.class].defaultCostBps;
