import { boughtParams, bpsText, parsePercentBps, parseQuantity, quantityText } from '../holding-text';

describe('holding text', () => {
  it('reads quantities in Western or Arabic digits', () => {
    expect(parseQuantity('0.015')).toBe(0.015);
    expect(parseQuantity('٠٫٥')).toBe(0.5);
    expect(parseQuantity('100')).toBe(100);
    expect(parseQuantity('0')).toBeNull();
    expect(parseQuantity('abc')).toBeNull();
    expect(quantityText(1500)).toBe('1,500');
    expect(quantityText(0.00012)).toBe('0.00012');
  });

  it('reads a yearly rate in percent', () => {
    expect(parsePercentBps('22')).toBe(2200);
    expect(parsePercentBps('22.5%')).toBe(2250);
    expect(parsePercentBps('٢٧')).toBe(2700);
    expect(parsePercentBps('0')).toBeNull();
    expect(parsePercentBps('120')).toBeNull();
    expect(bpsText(2250)).toBe('22.5%');
    expect(bpsText(2200)).toBe('22%');
  });

  it('prefills "I bought it" for markets you can hold', () => {
    expect(boughtParams('GOLD24_EGP', 500_000)).toEqual({ kind: 'gold', karat: '24', cost: '500000' });
    expect(boughtParams('USD_EGP', 0)).toEqual({ kind: 'fx' });
    expect(boughtParams('ETH_USDT', 100)).toEqual({ kind: 'crypto', asset: 'ETH_USDT', cost: '100' });
    // World gold is a price signal, not something bought in Egypt.
    expect(boughtParams('GOLD_WORLD_USD', 100)).toBeNull();
    expect(boughtParams('SILVER_WORLD_USD', 100)).toBeNull();
    expect(boughtParams('SILVER999_EGP', 0)).toEqual({ kind: 'silver', fineness: '999' });
    expect(boughtParams('EGX_COMI', 2_500_000)).toEqual({ kind: 'stock', asset: 'EGX_COMI', cost: '2500000' });
  });
});
