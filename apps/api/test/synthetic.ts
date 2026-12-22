/** Synthetic price series for engine tests. Test data only: not real prices. */

/** Deterministic random numbers, so the synthetic series are the same on every run. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (rnd: () => number) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

/** Synthetic prices (test data only): a random walk with drift, or one that swings back to its mean. */
export function walk(n: number, seed: number, drift = 0, vol = 0.01) {
  const rnd = random(seed);
  const out = [100];
  for (let i = 1; i < n; i++) out.push(out[i - 1]! * Math.exp(drift + vol * gauss(rnd)));
  return out;
}
export function meanReverting(n: number, seed: number) {
  const rnd = random(seed);
  const out: number[] = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    // Pulled back toward its long-run level: falls tend to be followed by rises.
    x = 0.97 * x + 0.012 * gauss(rnd);
    out.push(100 * Math.exp(x + 0.0002 * i));
  }
  return out;
}
