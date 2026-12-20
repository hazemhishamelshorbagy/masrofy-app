import { describe, expect, it } from 'vitest';

import { addMoney, formatMoney, normalizeDigits, parseAmount } from './money';

describe('normalizeDigits', () => {
  it('converts Arabic-Indic and Eastern Arabic-Indic digits', () => {
    expect(normalizeDigits('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789');
    expect(normalizeDigits('۱۲۳')).toBe('123');
  });
});

describe('parseAmount', () => {
  it('parses whole numbers into minor units', () => {
    expect(parseAmount('12', 'EGP')).toBe(1200);
  });

  it('accepts ".", "," and "٫" as decimal separators', () => {
    expect(parseAmount('12.5', 'EGP')).toBe(1250);
    expect(parseAmount('12,50', 'EGP')).toBe(1250);
    expect(parseAmount('12٫05', 'EGP')).toBe(1205);
  });

  it('accepts Arabic-Indic digits', () => {
    expect(parseAmount('١٢٫٥', 'EGP')).toBe(1250);
    expect(parseAmount('٣٥٠', 'EGP')).toBe(35000);
  });

  it('respects the currency minor digits', () => {
    expect(parseAmount('1.234', 'KWD')).toBe(1234);
    expect(parseAmount('1.234', 'EGP')).toBeNull();
  });

  it('avoids floating point errors', () => {
    // 0.1 + 0.2 style problems: 19.99 * 100 is 1998.9999999999998 in floats
    expect(parseAmount('19.99', 'EGP')).toBe(1999);
    expect(parseAmount('0.07', 'EGP')).toBe(7);
  });

  it('ignores surrounding spaces and a trailing separator', () => {
    expect(parseAmount('  50 ', 'EGP')).toBe(5000);
    expect(parseAmount('50.', 'EGP')).toBe(5000);
  });

  it('rejects empty, zero, negative and malformed input', () => {
    for (const bad of ['', '   ', '0', '0.00', '-5', 'abc', '1.2.3', '1e5', '.5']) {
      expect(parseAmount(bad, 'EGP'), bad).toBeNull();
    }
  });

  it('rejects amounts that are too big to be exact', () => {
    expect(parseAmount('99999999999999999999', 'EGP')).toBeNull();
  });
});

describe('formatMoney', () => {
  it('formats with the right number of decimals', () => {
    const text = formatMoney({ amountMinor: 1250, currency: 'EGP' }, 'en-US');
    expect(text).toContain('12.50');
    expect(text).toContain('EGP');
  });

  it('uses three decimals for KWD', () => {
    expect(formatMoney({ amountMinor: 1234, currency: 'KWD' }, 'en-US')).toContain('1.234');
  });
});

describe('addMoney', () => {
  it('adds the same currency', () => {
    expect(addMoney({ amountMinor: 100, currency: 'EGP' }, { amountMinor: 50, currency: 'EGP' })).toEqual({
      amountMinor: 150,
      currency: 'EGP',
    });
  });

  it('refuses to mix currencies', () => {
    expect(() =>
      addMoney({ amountMinor: 100, currency: 'EGP' }, { amountMinor: 50, currency: 'USD' }),
    ).toThrow();
  });
});
