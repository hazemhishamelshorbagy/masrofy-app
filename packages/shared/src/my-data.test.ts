import { describe, expect, it } from 'vitest';

import { csvCell, csvRow, deleteAccountSchema, minorToPlain } from './my-data';

describe('my data', () => {
  it('writes safe spreadsheet cells', () => {
    expect(csvCell('Koshary')).toBe('Koshary');
    expect(csvCell('rent, March')).toBe('"rent, March"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    // Text that would run as a formula in Excel stays text.
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('-5 discount')).toBe("'-5 discount");
    expect(csvCell(-12.5)).toBe('-12.5');
    expect(csvCell(null)).toBe('');
    expect(csvRow(['a', 1, null, 'b\nc'])).toBe('a,1,,"b\nc"');
  });

  it('writes money in plain units', () => {
    expect(minorToPlain(123456)).toBe('1234.56');
    expect(minorToPlain(-5)).toBe('-0.05');
    expect(minorToPlain(700, 0)).toBe('700');
  });

  it('needs the email to delete the account', () => {
    expect(deleteAccountSchema.safeParse({ email: ' Ahmed@Example.com ' }).data).toEqual({ email: 'ahmed@example.com' });
    expect(deleteAccountSchema.safeParse({}).success).toBe(false);
  });
});
