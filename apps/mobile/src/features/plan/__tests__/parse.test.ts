import { monthFrom, parseDateInput, parseDay, parseMonth, parseWhole, bpsToInput, parsePercent } from '../parse';

describe('plan input parsing', () => {
  it('reads a day of the month, also in Arabic digits', () => {
    expect(parseDay('25')).toBe(25);
    expect(parseDay('٢٥')).toBe(25);
    expect(parseDay(' 1 ')).toBe(1);
    expect(parseDay('0')).toBeNull();
    expect(parseDay('32')).toBeNull();
    expect(parseDay('2.5')).toBeNull();
    expect(parseDay('')).toBeNull();
  });

  it('reads whole numbers in a range', () => {
    expect(parseWhole('10', 2, 60)).toBe(10);
    expect(parseWhole('1', 2, 60)).toBeNull();
    expect(parseWhole('abc', 2, 60)).toBeNull();
  });

  it('reads a month as YYYY-MM', () => {
    expect(parseMonth('2027-2')).toBe('2027-02');
    expect(parseMonth('٢٠٢٧-١٢')).toBe('2027-12');
    expect(parseMonth('2027-13')).toBeNull();
    expect(parseMonth('02-2027')).toBeNull();
  });

  it('reads a real date only', () => {
    expect(parseDateInput('2027-12-20')).toBe('2027-12-20');
    expect(parseDateInput('2027-2-3')).toBe('2027-02-03');
    expect(parseDateInput('2027-02-30')).toBeNull();
    expect(parseDateInput('20/12/2027')).toBeNull();
  });

  it('moves months forward and across years', () => {
    expect(monthFrom('2027-01-10')).toBe('2027-01');
    expect(monthFrom('2026-12-31', 1)).toBe('2027-01');
    expect(monthFrom('2027-01-10', 13)).toBe('2028-02');
  });
});

describe('percent', () => {
  it('reads a yearly percent as basis points', () => {
    expect(parsePercent('22.5')).toBe(2250);
    expect(parsePercent('٢٢٫٥')).toBe(2250);
    expect(parsePercent('13%')).toBe(1300);
    expect(parsePercent('')).toBeNull();
    expect(parsePercent('abc')).toBeUndefined();
    expect(parsePercent('150')).toBeUndefined();
    expect(bpsToInput(2250)).toBe('22.5');
    expect(bpsToInput(null)).toBe('');
  });
});
