import { describe, expect, it } from 'vitest';

import { convertMinor, isValidRate, parseRate } from './fx';

describe('convertMinor', () => {
  it('converts USD to EGP exactly', () => {
    expect(convertMinor(2000, 'USD', 'EGP', '50.25')).toBe(100500); // 20 USD → 1005 EGP
  });

  it('handles different minor digits (KWD has 3)', () => {
    expect(convertMinor(1000, 'KWD', 'EGP', '160.5')).toBe(16050); // 1 KWD → 160.50 EGP
    expect(convertMinor(16050, 'EGP', 'KWD', '0.00623')).toBe(1000); // 160.50 EGP → 0.99992 KWD → 1.000
  });

  it('rounds half up to the nearest minor unit', () => {
    expect(convertMinor(1, 'USD', 'EGP', '0.5')).toBe(1); // 0.005 → 0.01
    expect(convertMinor(1, 'USD', 'EGP', '0.49')).toBe(0);
    expect(convertMinor(333, 'USD', 'EGP', '50.123456')).toBe(16691); // 166.911108... → 166.91
  });

  it('keeps the sign for negative balances', () => {
    expect(convertMinor(-2000, 'USD', 'EGP', '50.25')).toBe(-100500);
  });

  it('rate 1 keeps the amount', () => {
    expect(convertMinor(12345, 'EGP', 'EGP', '1')).toBe(12345);
  });

  it('rejects bad rates', () => {
    expect(() => convertMinor(100, 'USD', 'EGP', '0')).toThrow();
    expect(() => convertMinor(100, 'USD', 'EGP', '-5')).toThrow();
    expect(() => convertMinor(100, 'USD', 'EGP', 'abc')).toThrow();
  });
});

describe('rates', () => {
  it('validates rate strings', () => {
    expect(isValidRate('50.25')).toBe(true);
    expect(isValidRate('0.0001')).toBe(true);
    expect(isValidRate('0')).toBe(false);
    expect(isValidRate('0.000')).toBe(false);
    expect(isValidRate('1e3')).toBe(false);
    expect(isValidRate('1.12345678901')).toBe(false); // more than 10 decimals
  });

  it('parses what users type, including Arabic digits', () => {
    expect(parseRate('٥٠٫٢٥')).toBe('50.25');
    expect(parseRate(' 50,25 ')).toBe('50.25');
    expect(parseRate('')).toBeNull();
  });
});
