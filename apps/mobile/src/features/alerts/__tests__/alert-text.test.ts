import type { PriceAlert } from '@masrofy/shared';

import { i18n } from '@/i18n';

import { alertCurrency, alertHitText, alertTitle } from '../alert-text';

const t = i18n.t.bind(i18n);
const alert: PriceAlert = {
  id: 'a',
  assetSymbol: 'GOLD21_EGP',
  direction: 'below',
  target: 5300,
  status: 'hit',
  price: 5250,
  priceDate: '2026-12-23',
  hitOn: '2026-12-23',
  hitPrice: 5250,
  createdAt: '2026-12-22T12:00:00.000Z',
};

describe('alert text', () => {
  it('names the price, the direction and the currency', () => {
    expect(alertTitle(alert, t)).toBe('Gold 21K (gram) below EGP 5,300');
    expect(alertHitText(alert, t)).toBe('Fell to EGP 5,250 on 2026-12-23');
    expect(alertTitle({ ...alert, assetSymbol: 'EGX_COMI', direction: 'above', target: 140 }, t)).toBe('CIB above EGP 140.00');
    expect(alertCurrency('BTC_USDT')).toBe('USD');
    expect(alertCurrency('SILVER_WORLD_USD')).toBe('USD');
    expect(alertCurrency('SILVER999_EGP')).toBe('EGP');
    expect(alertHitText({ ...alert, hitOn: null, hitPrice: null, status: 'waiting' }, t)).toBe('');
  });
});
