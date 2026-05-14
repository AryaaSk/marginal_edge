import type { PointWithCI } from '../domain/types.ts';

/**
 * Generic non-parametric bootstrap utility.
 *
 * Given an iid sample x_1, ..., x_n and a statistic T(sample), the bootstrap
 * estimates the sampling distribution of T by repeatedly drawing samples
 * (with replacement, size n) from the original data and computing T on each.
 * The empirical 2.5/97.5 percentiles of those bootstrap statistics give a
 * 95% percentile-method confidence interval.
 *
 * We use B = 1000 by default, which is the standard balance between accuracy
 * and runtime for sample sizes in the hundreds.
 */

export interface BootstrapOptions {
  /** Number of bootstrap resamples. */
  B?: number;
  /** Lower percentile (default 0.025 for a 95% CI). */
  alphaLow?: number;
  /** Upper percentile (default 0.975 for a 95% CI). */
  alphaHigh?: number;
  /**
   * Deterministic seed for resampling. If provided, results are reproducible.
   * Internally we use a Mulberry32 PRNG seeded from this.
   */
  seed?: number;
}

/**
 * Bootstrap a statistic over a sample, returning a 95% CI.
 *
 * The `statistic` must be a function of the sample as a whole (not per
 * element). For per-element means, see `bootstrapMean` below.
 */
export function bootstrap<T>(
  sample: T[],
  statistic: (resample: T[]) => number,
  options: BootstrapOptions = {},
): PointWithCI {
  const B = options.B ?? 1000;
  const alphaLow = options.alphaLow ?? 0.025;
  const alphaHigh = options.alphaHigh ?? 0.975;
  const rng = options.seed !== undefined ? mulberry32(options.seed) : Math.random;

  if (sample.length === 0) {
    return { mean: NaN, ciLow: NaN, ciHigh: NaN };
  }

  const point = statistic(sample);
  const n = sample.length;
  const stats: number[] = new Array(B);
  const buf: T[] = new Array(n);

  for (let b = 0; b < B; b++) {
    for (let i = 0; i < n; i++) {
      buf[i] = sample[Math.floor(rng() * n)];
    }
    stats[b] = statistic(buf);
  }

  stats.sort((a, b) => a - b);
  const ciLow = quantile(stats, alphaLow);
  const ciHigh = quantile(stats, alphaHigh);
  return { mean: point, ciLow, ciHigh };
}

/**
 * Bootstrap the mean of a numeric array. The common case; faster than the
 * generic version because it can use a running sum.
 */
export function bootstrapMean(sample: number[], options: BootstrapOptions = {}): PointWithCI {
  return bootstrap(sample, (s) => mean(s), options);
}

/**
 * Paired bootstrap of the mean difference between two same-length arrays.
 * Used to compute Δ vs baseline with a 95% CI, preserving pairing (e.g.
 * per-record log-loss differences are correlated).
 */
export function bootstrapPairedDelta(
  a: number[],
  b: number[],
  options: BootstrapOptions = {},
): PointWithCI {
  if (a.length !== b.length) {
    throw new Error(`Paired bootstrap requires equal-length arrays (${a.length} vs ${b.length})`);
  }
  const deltas = a.map((v, i) => v - b[i]);
  return bootstrapMean(deltas, options);
}

/**
 * "Is this difference statistically significant at the 95% level?" — true
 * iff the 95% CI excludes zero.
 */
export function isSignificant(ci: PointWithCI): boolean {
  if (!Number.isFinite(ci.ciLow) || !Number.isFinite(ci.ciHigh)) return false;
  return (ci.ciLow > 0 && ci.ciHigh > 0) || (ci.ciLow < 0 && ci.ciHigh < 0);
}

export function mean(arr: number[]): number {
  if (arr.length === 0) return NaN;
  let sum = 0;
  for (const x of arr) sum += x;
  return sum / arr.length;
}

/**
 * Linear-interpolation quantile (compatible with Type 7 in R / NumPy default).
 * Assumes `sorted` is already sorted ascending.
 */
export function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  if (sorted.length === 1) return sorted[0];
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

/**
 * Mulberry32 PRNG. Deterministic given a seed. Quality is sufficient for
 * bootstrap resampling.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
