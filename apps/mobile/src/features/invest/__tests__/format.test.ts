import { mergeByScore, percent, signedPercent } from '../format';

describe('invest format', () => {
  it('writes returns with a sign', () => {
    expect(signedPercent(310)).toBe('+3.1%');
    expect(signedPercent(-240)).toBe('−2.4%');
    expect(signedPercent(100)).toBe('+1%');
    expect(signedPercent(0)).toBe('0%');
    expect(percent(7249)).toBe('72%');
  });

  it('merges personal and market chances by score', () => {
    const merged = mergeByScore([{ id: 'p1', score: 100 }, { id: 'p2', score: 50 }], [{ id: 'm1', score: 60 }]);
    expect(merged.map((c) => c.id)).toEqual(['p1', 'm1', 'p2']);
  });
});
