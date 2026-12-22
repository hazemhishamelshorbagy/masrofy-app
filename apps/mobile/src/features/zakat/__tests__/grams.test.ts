import { gramsText, parseGrams } from '../grams';

describe('grams', () => {
  it('reads grams, with Arabic digits too, as milligrams', () => {
    expect(parseGrams('12.5')).toBe(12_500);
    expect(parseGrams('١٢٫٥')).toBe(12_500);
    expect(parseGrams('85')).toBe(85_000);
    expect(parseGrams('0.125')).toBe(125);
  });

  it('refuses nothing, zero, words and too many decimals', () => {
    expect(parseGrams('')).toBeNull();
    expect(parseGrams('0')).toBeNull();
    expect(parseGrams('abc')).toBeNull();
    expect(parseGrams('1.2345')).toBeNull();
  });

  it('writes milligrams back as grams', () => {
    expect(gramsText(12_500)).toBe('12.5');
    expect(gramsText(85_000)).toBe('85');
  });
});
