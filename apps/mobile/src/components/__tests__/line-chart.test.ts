import { smoothPath } from '../line-chart';

describe('smoothPath', () => {
  it('is empty with no points and a lone move with one', () => {
    expect(smoothPath([])).toBe('');
    expect(smoothPath([{ x: 5, y: 10 }])).toBe('M5.0 10.0');
  });
  it('draws one curve between each pair of points and ends on the last point', () => {
    const d = smoothPath([
      { x: 0, y: 100 },
      { x: 50, y: 20 },
      { x: 100, y: 60 },
    ]);
    expect(d.startsWith('M0.0 100.0')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(2);
    expect(d.endsWith('100.0 60.0')).toBe(true);
  });
});
