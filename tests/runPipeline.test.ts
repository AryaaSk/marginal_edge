import { describe, it, expect } from 'vitest';
import {
  compilePipeline,
  trainAndEvaluate,
  simulatePipeline,
} from '../lib/execution/runPipeline.ts';
import type { PipelineConfig, UnknownRecord } from '../lib/domain/types.ts';

const baseConfig = (overrides: Partial<PipelineConfig> = {}): PipelineConfig => ({
  name: 'test',
  rawDataIds: [],
  splitField: 'date',
  splitValue: '2023-01-01',
  conversionPrompt: '',
  outcomeExtractor: 'export function extractOutcome(r) { return r.outcome; }',
  oddsExtractor: 'export function extractOdds(r) { return r.odds; }',
  recordSummaryExtractor: 'export function extractRecordSummary(r) { return String(r.date); }',
  predictionCode: `
    export function train(records) {}
    export function predict(record) { return 1 / record.odds; }
  `,
  decisionCode: `
    export function decide(prediction, record, config) {
      const M = record.odds;
      const O = 1 / prediction.p;
      const thresh = (config && config.threshold) || 0.05;
      if (O < M * (1 - thresh)) return { action: 'BACK', stake: 1 };
      if (O > M * (1 + thresh)) return { action: 'LAY', stake: 1 };
      return { action: 'SKIP', stake: 0 };
    }
  `,
  decisionConfig: { defaultStake: 1, commission: 0.05, threshold: 0.05 },
  ...overrides,
});

const sampleRecords = (n: number, oddsFn: (i: number) => number): UnknownRecord[] => {
  const out: UnknownRecord[] = [];
  for (let i = 0; i < n; i++) {
    const year = 2022 + Math.floor(i / 50);
    const month = String((i % 12) + 1).padStart(2, '0');
    const day = String(((i * 7) % 27) + 1).padStart(2, '0');
    out.push({
      date: `${year}-${month}-${day}`,
      odds: oddsFn(i),
      outcome: i % 3 === 0 ? 1 : 0,
    });
  }
  return out;
};

describe('compilePipeline', () => {
  it('resolves all required exports', () => {
    const compiled = compilePipeline(baseConfig());
    expect(typeof compiled.extractOutcome).toBe('function');
    expect(typeof compiled.extractOdds).toBe('function');
    expect(typeof compiled.predict).toBe('function');
    expect(typeof compiled.decide).toBe('function');
    expect(typeof compiled.train).toBe('function');
  });

  it('throws if predict is missing', () => {
    expect(() =>
      compilePipeline(baseConfig({ predictionCode: '// no predict' })),
    ).toThrow(/predict/);
  });
});

describe('trainAndEvaluate', () => {
  it('produces an evaluation with both metrics and CIs', () => {
    const records = sampleRecords(150, (i) => 1 + ((i % 20) + 1) / 10);
    const result = trainAndEvaluate({
      config: baseConfig(),
      structured: records,
      bootstrapSeed: 7,
    });
    expect(result.numSamples).toBeGreaterThan(0);
    expect(result.logLoss.ciLow).toBeLessThanOrEqual(result.logLoss.mean);
    expect(result.logLoss.ciHigh).toBeGreaterThanOrEqual(result.logLoss.mean);
    expect(result.vsBaseline.logLossDelta.mean).toBeCloseTo(0, 8);
    expect(result.failedRecords).toHaveLength(0);
  });

  it('captures per-record predict() errors', () => {
    const records = sampleRecords(60, () => 2.0);
    const config = baseConfig({
      predictionCode: `
        export function predict(record) {
          if (record.outcome === 1) throw new Error('nope');
          return 0.5;
        }
      `,
    });
    const r = trainAndEvaluate({ config, structured: records, bootstrapSeed: 1 });
    expect(r.failedRecords.length).toBeGreaterThan(0);
  });
});

describe('simulatePipeline', () => {
  it('runs end-to-end and returns shape-complete result', () => {
    const records = sampleRecords(120, (i) => 1.5 + ((i % 5) + 1) / 5);
    const r = simulatePipeline({
      config: baseConfig(),
      structured: records,
      bootstrapSeed: 1,
    });
    expect(r.bets.length).toBeGreaterThan(0);
    expect(r.pnlCurve.length).toBe(r.bets.length);
    expect(typeof r.totalPnL.mean).toBe('number');
    expect(typeof r.clv.mean).toBe('number');
  });

  it('overconfident model loses money on average', () => {
    const records = sampleRecords(300, (i) => 1.5 + ((i % 10) + 1) / 10);
    const r = simulatePipeline({
      config: baseConfig({
        predictionCode: 'export function predict(r) { return 0.99; }',
      }),
      structured: records,
      bootstrapSeed: 1,
    });
    expect(r.totalPnL.mean).toBeLessThan(0);
  });
});
