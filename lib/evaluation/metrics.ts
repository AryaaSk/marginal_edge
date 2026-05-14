import type {
  CalibrationBucket,
  EvaluationResult,
  PointWithCI,
} from '../domain/types.ts';
import { bootstrapMean, bootstrapPairedDelta, isSignificant } from './bootstrap.ts';

/**
 * Evaluation metrics for binary probabilistic forecasts.
 *
 * Inputs are paired arrays: predicted probabilities and 0/1 outcomes,
 * indexed identically. The framework always also computes the same metrics
 * for the market-implied baseline (using 1/odds in place of the model's
 * prediction) so users can see whether their model genuinely beats market
 * pricing or merely re-prices the market.
 */

const EPS = 1e-12; // clip to avoid log(0)

/** Per-sample binary log loss: -[ y·log(p) + (1−y)·log(1−p) ]. */
export function perSampleLogLoss(predictions: number[], outcomes: (0 | 1)[]): number[] {
  return predictions.map((p, i) => {
    const y = outcomes[i];
    const clipped = Math.min(Math.max(p, EPS), 1 - EPS);
    return -(y * Math.log(clipped) + (1 - y) * Math.log(1 - clipped));
  });
}

/** Per-sample Brier score: (p − y)². */
export function perSampleBrier(predictions: number[], outcomes: (0 | 1)[]): number[] {
  return predictions.map((p, i) => {
    const d = p - outcomes[i];
    return d * d;
  });
}

/** Top-1 accuracy: fraction of samples where (p ≥ 0.5) matched the outcome. */
export function accuracy(predictions: number[], outcomes: (0 | 1)[]): number {
  if (predictions.length === 0) return 0;
  let correct = 0;
  for (let i = 0; i < predictions.length; i++) {
    const pred = predictions[i] >= 0.5 ? 1 : 0;
    if (pred === outcomes[i]) correct++;
  }
  return correct / predictions.length;
}

/** 10 equal-width buckets over [0, 1]. Empty buckets are omitted. */
export function calibrationBuckets(
  predictions: number[],
  outcomes: (0 | 1)[],
  numBuckets = 10,
): CalibrationBucket[] {
  const buckets: Array<{ sumP: number; sumY: number; n: number }> = Array.from(
    { length: numBuckets },
    () => ({ sumP: 0, sumY: 0, n: 0 }),
  );
  for (let i = 0; i < predictions.length; i++) {
    const p = predictions[i];
    let idx = Math.floor(p * numBuckets);
    if (idx === numBuckets) idx = numBuckets - 1;
    if (idx < 0) idx = 0;
    buckets[idx].sumP += p;
    buckets[idx].sumY += outcomes[i];
    buckets[idx].n += 1;
  }
  const result: CalibrationBucket[] = [];
  for (let i = 0; i < numBuckets; i++) {
    const b = buckets[i];
    if (b.n === 0) continue;
    const lo = i / numBuckets;
    const hi = (i + 1) / numBuckets;
    result.push({
      bucket: `${lo.toFixed(2)}–${hi.toFixed(2)}`,
      avgPredicted: b.sumP / b.n,
      actualRate: b.sumY / b.n,
      count: b.n,
    });
  }
  return result;
}

/** The complete EvaluationResult given paired arrays + a baseline. */
export function evaluatePredictions(opts: {
  modelName: string;
  predictions: number[];
  baselinePredictions: number[];
  outcomes: (0 | 1)[];
  failedRecords: Array<{ recordIndex: number; error: string }>;
  bootstrapSeed?: number;
}): EvaluationResult {
  const { predictions, baselinePredictions, outcomes } = opts;
  const n = predictions.length;
  if (baselinePredictions.length !== n || outcomes.length !== n) {
    throw new Error(
      `evaluatePredictions: array length mismatch (preds=${n}, baseline=${baselinePredictions.length}, outcomes=${outcomes.length})`,
    );
  }

  const modelLL = perSampleLogLoss(predictions, outcomes);
  const modelBrier = perSampleBrier(predictions, outcomes);
  const baseLL = perSampleLogLoss(baselinePredictions, outcomes);
  const baseBrier = perSampleBrier(baselinePredictions, outcomes);

  const logLoss: PointWithCI = bootstrapMean(modelLL, { seed: opts.bootstrapSeed });
  const brier: PointWithCI = bootstrapMean(modelBrier, { seed: opts.bootstrapSeed });
  const logLossDelta: PointWithCI = bootstrapPairedDelta(modelLL, baseLL, {
    seed: opts.bootstrapSeed,
  });
  const brierDelta: PointWithCI = bootstrapPairedDelta(modelBrier, baseBrier, {
    seed: opts.bootstrapSeed,
  });

  return {
    modelName: opts.modelName,
    numSamples: n,
    logLoss,
    brier,
    accuracy: accuracy(predictions, outcomes),
    calibration: calibrationBuckets(predictions, outcomes),
    vsBaseline: {
      logLossDelta,
      brierDelta,
      // For log loss, NEGATIVE delta means model is better. Significant iff CI excludes 0
      // AND the direction is "better" (lower log loss). We'll surface direction in UI.
      significant: isSignificant(logLossDelta),
    },
    failedRecords: opts.failedRecords,
  };
}
