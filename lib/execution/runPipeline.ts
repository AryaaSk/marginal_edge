import type {
  CalibrationBucket,
  CachedArtifact,
  EvaluationResult,
  PipelineConfig,
  PointWithCI,
  SimulationResult,
  UnknownRecord,
} from '../domain/types.ts';
import { compileUserModule } from './runUserFunction.ts';
import { partitionRecords } from '../evaluation/partition.ts';
import { evaluatePredictions } from '../evaluation/metrics.ts';
import { runSimulation } from '../evaluation/simulation.ts';

/**
 * Top-level orchestration of a pipeline's user code.
 *
 * Composes:
 *   1. Compile and resolve the user's extractor + prediction + decision code.
 *   2. Partition records using `partitionRecords`.
 *   3. Run prediction's `train` on training partition, `predict` on validation.
 *   4. Compute evaluation metrics (with market baseline comparison + CIs).
 *   5. Run simulation on betting partition (only available after evaluation).
 *
 * Steps (3-4) and step (5) are exposed as separate functions because the
 * UI lets the user trigger them independently (Page 3 and Page 5).
 */

interface CompiledPipeline {
  extractOutcome: (record: UnknownRecord) => 0 | 1;
  extractOdds: (record: UnknownRecord) => number;
  extractRecordSummary: (record: UnknownRecord) => string;
  predict: (record: UnknownRecord) => number;
  train: (records: UnknownRecord[]) => void;
  decide: (
    prediction: { p: number },
    record: UnknownRecord,
    config: Record<string, unknown>,
  ) => { action: 'BACK' | 'LAY' | 'SKIP'; stake: number };
}

export function compilePipeline(config: PipelineConfig): CompiledPipeline {
  const outcomeMod = compileUserModule(config.outcomeExtractor, {
    filename: 'outcomeExtractor.js',
  });
  const oddsMod = compileUserModule(config.oddsExtractor, {
    filename: 'oddsExtractor.js',
  });
  const summaryMod = compileUserModule(
    config.recordSummaryExtractor ??
      "export function extractRecordSummary(r) { return JSON.stringify(r).slice(0, 80); }",
    { filename: 'recordSummary.js' },
  );
  const predMod = compileUserModule(config.predictionCode, {
    filename: 'predictionCode.js',
  });
  const decMod = compileUserModule(config.decisionCode, {
    filename: 'decisionCode.js',
  });

  const extractOutcome = needFn(outcomeMod.getExport<(r: UnknownRecord) => 0 | 1>('extractOutcome'), 'extractOutcome');
  const extractOdds = needFn(oddsMod.getExport<(r: UnknownRecord) => number>('extractOdds'), 'extractOdds');
  const extractRecordSummary = needFn(
    summaryMod.getExport<(r: UnknownRecord) => string>('extractRecordSummary'),
    'extractRecordSummary',
  );
  const predict = needFn(predMod.getExport<(r: UnknownRecord) => number>('predict'), 'predict');
  const train =
    predMod.getExport<(records: UnknownRecord[]) => void>('train') ?? (() => {});
  const decide = needFn(
    decMod.getExport<
      (
        prediction: { p: number },
        record: UnknownRecord,
        config: Record<string, unknown>,
      ) => { action: 'BACK' | 'LAY' | 'SKIP'; stake: number }
    >('decide'),
    'decide',
  );

  return { extractOutcome, extractOdds, extractRecordSummary, predict, train, decide };
}

function needFn<T extends Function>(fn: T | undefined, name: string): T {
  if (typeof fn !== 'function') {
    throw new Error(`User code did not export a function named "${name}"`);
  }
  return fn;
}

/**
 * Train the user's prediction model on the training partition, then
 * evaluate it on the validation partition. Computes the market baseline in
 * parallel from `extractOdds`.
 */
export function trainAndEvaluate(opts: {
  config: PipelineConfig;
  structured: UnknownRecord[];
  compiled?: CompiledPipeline;
  bootstrapSeed?: number;
}): EvaluationResult {
  const compiled = opts.compiled ?? compilePipeline(opts.config);
  const partition = partitionRecords(opts.structured, opts.config.splitField, opts.config.splitValue);

  // Attach outcome to training records so the user's train() doesn't need to
  // re-derive it. We do this by adding a (non-enumerable-but-readable) field.
  const trainingWithOutcome = partition.training.map((r) => ({
    ...r,
    outcome: compiled.extractOutcome(r),
  }));
  compiled.train(trainingWithOutcome);

  const predictions: number[] = [];
  const baselinePredictions: number[] = [];
  const outcomes: (0 | 1)[] = [];
  const failed: Array<{ recordIndex: number; error: string }> = [];

  for (let i = 0; i < partition.validation.length; i++) {
    const r = partition.validation[i];
    try {
      const p = compiled.predict(r);
      if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > 1) {
        throw new Error(`predict returned invalid probability: ${p}`);
      }
      const odds = compiled.extractOdds(r);
      const outcome = compiled.extractOutcome(r);
      if (!Number.isFinite(odds) || odds <= 1) {
        throw new Error(`extractOdds returned invalid odds: ${odds}`);
      }
      if (outcome !== 0 && outcome !== 1) {
        throw new Error(`extractOutcome must return 0 or 1, got ${outcome}`);
      }
      predictions.push(p);
      baselinePredictions.push(1 / odds);
      outcomes.push(outcome);
    } catch (e) {
      failed.push({ recordIndex: i, error: e instanceof Error ? e.message : String(e) });
    }
  }

  return evaluatePredictions({
    modelName: opts.config.name,
    predictions,
    baselinePredictions,
    outcomes,
    failedRecords: failed,
    bootstrapSeed: opts.bootstrapSeed,
  });
}

/**
 * Run the full back/lay simulation over the betting partition. Requires
 * that the prediction model has already been trained — typically callers
 * either re-run training first, or trust that the cached evaluation was
 * produced from the same `predictionCode` (which is the inputHash invariant).
 */
export function simulatePipeline(opts: {
  config: PipelineConfig;
  structured: UnknownRecord[];
  compiled?: CompiledPipeline;
  bootstrapSeed?: number;
}): SimulationResult {
  const compiled = opts.compiled ?? compilePipeline(opts.config);
  // We always (re)train so simulation results reflect the user's current
  // predictionCode even if invoked standalone.
  const partition = partitionRecords(opts.structured, opts.config.splitField, opts.config.splitValue);
  const trainingWithOutcome = partition.training.map((r) => ({
    ...r,
    outcome: compiled.extractOutcome(r),
  }));
  compiled.train(trainingWithOutcome);

  const commission = Number(opts.config.decisionConfig.commission ?? 0.05);
  const decisionConfig = opts.config.decisionConfig ?? {};
  return runSimulation({
    records: partition.betting,
    recordSummary: compiled.extractRecordSummary,
    predict: compiled.predict,
    decide: (prediction, record) => compiled.decide(prediction, record, decisionConfig),
    extractOutcome: compiled.extractOutcome,
    extractOdds: compiled.extractOdds,
    commission,
    dateField: opts.config.splitField,
    bootstrapSeed: opts.bootstrapSeed,
  });
}

/**
 * Wrap a body in a cached envelope tagged with the input hash. Helper used
 * by the API routes that compute structured/evaluation/simulation
 * artifacts.
 */
export function cached<T>(inputHash: string, body: T): CachedArtifact<T> {
  return {
    inputHash,
    computedAt: new Date().toISOString(),
    body,
  };
}

/** Re-export so consumers don't need to import from two places. */
export { partitionRecords };
export type { CalibrationBucket, PointWithCI };
