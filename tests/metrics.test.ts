import { describe, it, expect } from 'vitest';
import {
  perSampleLogLoss,
  perSampleBrier,
  accuracy,
  calibrationBuckets,
  evaluatePredictions,
} from '../lib/evaluation/metrics.ts';

describe('perSampleLogLoss', () => {
  it('returns 0 for a perfect confident correct prediction', () => {
    const losses = perSampleLogLoss([1 - 1e-12], [1]);
    expect(losses[0]).toBeLessThan(1e-9);
  });
  it('returns 0 for a perfect confident incorrect prediction (after clipping)', () => {
    // p=0 with outcome=1 → -log(eps) — large but finite
    const losses = perSampleLogLoss([0], [1]);
    expect(Number.isFinite(losses[0])).toBe(true);
    expect(losses[0]).toBeGreaterThan(20);
  });
  it('symmetric around 0.5', () => {
    const a = perSampleLogLoss([0.7], [1])[0];
    const b = perSampleLogLoss([0.3], [0])[0];
    expect(a).toBeCloseTo(b, 9);
  });
});

describe('perSampleBrier', () => {
  it('returns 0 for an exact prediction', () => {
    expect(perSampleBrier([1], [1])[0]).toBe(0);
    expect(perSampleBrier([0], [0])[0]).toBe(0);
  });
  it('returns 1 for a maximally wrong prediction', () => {
    expect(perSampleBrier([0], [1])[0]).toBe(1);
    expect(perSampleBrier([1], [0])[0]).toBe(1);
  });
});

describe('accuracy', () => {
  it('counts correct top-1 predictions with threshold 0.5', () => {
    expect(accuracy([0.6, 0.4, 0.7, 0.3], [1, 0, 1, 0])).toBe(1);
    expect(accuracy([0.6, 0.6, 0.6, 0.6], [1, 0, 1, 0])).toBeCloseTo(0.5, 10);
  });
});

describe('calibrationBuckets', () => {
  it('places predictions into the right bin', () => {
    const preds = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95];
    const outs: (0 | 1)[] = [0, 0, 0, 1, 0, 1, 1, 1, 1, 1];
    const buckets = calibrationBuckets(preds, outs);
    expect(buckets).toHaveLength(10);
    for (let i = 0; i < buckets.length; i++) {
      expect(buckets[i].count).toBe(1);
    }
  });
  it('empty buckets are omitted', () => {
    const buckets = calibrationBuckets([0.5, 0.5], [0, 1]);
    expect(buckets).toHaveLength(1);
    expect(buckets[0].count).toBe(2);
    expect(buckets[0].actualRate).toBeCloseTo(0.5, 10);
  });
});

describe('evaluatePredictions', () => {
  it('produces well-formed result with consistent CIs', () => {
    const n = 200;
    const preds: number[] = [];
    const base: number[] = [];
    const outs: (0 | 1)[] = [];
    for (let i = 0; i < n; i++) {
      preds.push(0.4 + (i % 10) * 0.02);
      base.push(0.5);
      outs.push(i % 2 === 0 ? 1 : 0);
    }
    const r = evaluatePredictions({
      modelName: 'test',
      predictions: preds,
      baselinePredictions: base,
      outcomes: outs,
      failedRecords: [],
      bootstrapSeed: 42,
    });
    expect(r.numSamples).toBe(n);
    expect(r.logLoss.ciLow).toBeLessThanOrEqual(r.logLoss.mean);
    expect(r.logLoss.ciHigh).toBeGreaterThanOrEqual(r.logLoss.mean);
    expect(r.brier.ciLow).toBeLessThanOrEqual(r.brier.mean);
    expect(r.brier.ciHigh).toBeGreaterThanOrEqual(r.brier.mean);
    expect(r.vsBaseline.logLossDelta).toBeDefined();
    expect(r.vsBaseline.brierDelta).toBeDefined();
    expect(typeof r.vsBaseline.significant).toBe('boolean');
  });
});
