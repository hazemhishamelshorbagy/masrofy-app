import { localDayIso, minorToInput, nowIso } from '../format';

describe('minorToInput', () => {
  it('turns minor units back into typed text', () => {
    expect(minorToInput(1250, 2)).toBe('12.50');
    expect(minorToInput(5, 2)).toBe('0.05');
    expect(minorToInput(-200000, 2)).toBe('2000.00');
    expect(minorToInput(1234, 3)).toBe('1.234');
  });
});

describe('localDayIso', () => {
  it('gives noon of the local day with an offset', () => {
    const iso = localDayIso(1, new Date(2026, 0, 1, 0, 30));
    expect(iso.startsWith('2025-12-31T12:00:00')).toBe(true);
    expect(Number.isNaN(new Date(iso).getTime())).toBe(false);
  });
});

describe('nowIso', () => {
  it('keeps the local clock time', () => {
    expect(nowIso(new Date(2026, 11, 21, 14, 5, 9)).startsWith('2026-12-21T14:05:09')).toBe(true);
  });
});
