import { describe, it, expect } from 'vitest';
import {
  bootstrap,
  bootstrapMean,
  bootstrapPairedDelta,
  isSignificant,
  mean,
  quantile,
} from '../lib/evaluation/bootstrap.ts';

describe('mean', () => {
  it('returns 0 for empty (NaN)', () => {
    expect(mean([])).toBeNaN();
  });
  it('matches arithmetic average', () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5);
  });
});

describe('quantile', () => {
  it('handles edge probabilities', () => {
    const xs = [1, 2, 3, 4, 5];
    expect(quantile(xs, 0)).toBe(1);
    expect(quantile(xs, 1)).toBe(5);
    expect(quantile(xs, 0.5)).toBe(3);
  });
  it('interpolates linearly', () => {
    const xs = [10, 20, 30, 40];
    // h = 3 * 0.5 = 1.5  -> 20 + 0.5 * (30 - 20) = 25
    expect(quantile(xs, 0.5)).toBeCloseTo(25, 6);
  });
});

describe('bootstrap CI properties', () => {
  it('is reproducible given a seed', () => {
    const data = Array.from({ length: 50 }, (_, i) => i);
    const a = bootstrapMean(data, { seed: 42, B: 500 });
    const b = bootstrapMean(data, { seed: 42, B: 500 });
    expect(a.mean).toBe(b.mean);
    expect(a.ciLow).toBe(b.ciLow);
    expect(a.ciHigh).toBe(b.ciHigh);
  });

  it('point estimate equals the sample mean', () => {
    const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const r = bootstrapMean(data, { seed: 1, B: 100 });
    expect(r.mean).toBeCloseTo(5.5, 6);
  });

  it('CI contains the population mean of a known distribution most of the time', () => {
    // Generate from N(mu=10, sigma=2). With n=200, the CI should contain 10
    // with high probability across many trials.
    const popMu = 10;
    let inside = 0;
    const trials = 20;
    const rng = mulberry32Seed(7);
    for (let t = 0; t < trials; t++) {
      const sample: number[] = [];
      for (let i = 0; i < 200; i++) {
        // Box-Muller from two uniform draws
        const u1 = rng();
        const u2 = rng();
        const z = Math.sqrt(-2 * Math.log(u1 || 1e-12)) * Math.cos(2 * Math.PI * u2);
        sample.push(popMu + 2 * z);
      }
      const ci = bootstrapMean(sample, { seed: t * 31 + 1, B: 400 });
      if (popMu >= ci.ciLow && popMu <= ci.ciHigh) inside++;
    }
    // For 95% nominal coverage with n=200 and Gaussian data, this should be
    // very close to 1.0. Allow 80% as a conservative threshold to avoid flakes.
    expect(inside / trials).toBeGreaterThanOrEqual(0.8);
  });

  it('paired bootstrap delta is the same as the difference of means for matched-equal arrays', () => {
    const a = [1, 2, 3, 4, 5];
    const r = bootstrapPairedDelta(a, a, { seed: 1, B: 100 });
    expect(r.mean).toBeCloseTo(0, 10);
    expect(r.ciLow).toBeCloseTo(0, 10);
    expect(r.ciHigh).toBeCloseTo(0, 10);
  });

  it('isSignificant returns true when CI excludes zero', () => {
    expect(isSignificant({ mean: 0.1, ciLow: 0.05, ciHigh: 0.15 })).toBe(true);
    expect(isSignificant({ mean: -0.1, ciLow: -0.15, ciHigh: -0.05 })).toBe(true);
    expect(isSignificant({ mean: 0.01, ciLow: -0.02, ciHigh: 0.05 })).toBe(false);
  });
});

describe('generic bootstrap', () => {
  it('returns NaN for empty input', () => {
    const r = bootstrap([] as number[], mean);
    expect(r.mean).toBeNaN();
  });
});

// Re-implementation of the seeded RNG so tests don't depend on internal exports.
function mulberry32Seed(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
