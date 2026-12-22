import type { AlertSymbol, PriceAlert } from '@masrofy/shared';
import type { TFunction } from 'i18next';

import { priceText } from '@/features/invest/format';

/** Each market's currency: world prices and crypto are in dollars, the rest in pounds. */
export const alertCurrency = (symbol: AlertSymbol) =>
  symbol.endsWith('_USD') || symbol.endsWith('_USDT') ? 'USD' : 'EGP';

/** "Gold 21K (gram)", "CIB (Commercial International Bank)"… */
export const alertName = (symbol: AlertSymbol, t: TFunction) =>
  symbol === 'GOLD21_EGP' ? t('invest.prices.gold21') : t(`invest.prices.names.${symbol}`);

/** "Gold 21K (gram) below EGP 5,300" */
export function alertTitle(a: PriceAlert, t: TFunction): string {
  return t(`alerts.${a.direction}`, { name: alertName(a.assetSymbol, t), price: priceText(a.target, alertCurrency(a.assetSymbol)) });
}

/** What the banner says once reached: "fell to EGP 5,250 on 2026-12-23". */
export function alertHitText(a: PriceAlert, t: TFunction): string {
  if (a.hitPrice === null || a.hitOn === null) return '';
  return t(a.direction === 'below' ? 'alerts.fellTo' : 'alerts.roseTo', {
    price: priceText(a.hitPrice, alertCurrency(a.assetSymbol)),
    date: a.hitOn,
  });
}
