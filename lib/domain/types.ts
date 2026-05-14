/**
 * Domain types for the Betfair Edge framework.
 *
 * Two concerns live here:
 *
 *  1. **Framework-level types** — these describe the pipeline shape itself
 *     (Pipeline, PipelineConfig, RawDataItem, EvaluationResult, etc.). The
 *     framework code uses these directly.
 *
 *  2. **Untyped user records** — the structured output of a pipeline's
 *     conversion step is an array of objects of any shape. The framework
 *     never inspects those objects directly; it routes everything through
 *     the user-authored outcome/odds extractors. So we use `UnknownRecord`
 *     as the placeholder type at framework boundaries.
 */

/** An opaque record produced by the user's conversion prompt. */
export type UnknownRecord = Record<string, unknown>;

/** A piece of raw data stored in the global raw store. */
export interface RawDataItem {
  /** Stable UUID. Pipelines reference raw data by this ID. */
  id: string;
  /** Human-readable source description, e.g. "football-data.co.uk E0 2024-25". */
  source: string;
  /** MIME-like type indicator, e.g. "text/csv", "text/html", "application/json". */
  type: string;
  /** ISO timestamp when this item was added. */
  fetchedAt: string;
  /** Free-text description (shown in UI). */
  description: string;
  /** Tags for filtering, e.g. ["football-data.co.uk", "premier-league", "2425"]. */
  tags: string[];
  /** Absolute path to the raw content file on disk. */
  contentPath: string;
}

/** Configuration for a single pipeline. Everything domain-specific lives here. */
export interface PipelineConfig {
  name: string;
  /** Raw data IDs the conversion prompt operates on. */
  rawDataIds: string[];

  /** Universal split: field name on a structured record used to partition records. */
  splitField: string;
  /** Records with `splitField < splitValue` go to training; the rest to betting. */
  splitValue: string;

  /** Markdown describing how to convert raw → structured records. Run by claude -p. */
  conversionPrompt: string;

  /** JS function body — returns 0 or 1 from a record. */
  outcomeExtractor: string;
  /** JS function body — returns decimal odds from a record. */
  oddsExtractor: string;
  /** Optional JS function body — returns a UI summary string from a record. */
  recordSummaryExtractor?: string;

  /** JS — train(records: UnknownRecord[]) and predict(record: UnknownRecord) → number. */
  predictionCode: string;
  /** JS — decide(prediction, record, config) → { action, stake }. */
  decisionCode: string;

  /** Free-form configuration object exposed to decide() as the `config` argument. */
  decisionConfig: Record<string, unknown>;
}

/** Live operational status of a pipeline. */
export type PipelineStage =
  | 'idle'
  | 'converting'
  | 'training'
  | 'simulating'
  | 'error';

export interface PipelineStatus {
  stage: PipelineStage;
  message?: string;
  startedAt?: string;
}

/** The pipeline record stored on disk under `config.json`. */
export interface Pipeline {
  id: string;
  createdAt: string;
  updatedAt: string;
  config: PipelineConfig;
}

/** Wrapper for a cached computation product. Tagged with the hash of its inputs. */
export interface CachedArtifact<T> {
  /** SHA-256 of the canonicalised inputs that produced this body. */
  inputHash: string;
  /** ISO timestamp when this body was computed. */
  computedAt: string;
  body: T;
}

/** A bootstrap-derived point estimate with a 95% confidence interval. */
export interface PointWithCI {
  mean: number;
  ciLow: number;
  ciHigh: number;
}

/** A single calibration bucket for the predicted-vs-actual chart. */
export interface CalibrationBucket {
  /** Bucket label, e.g. "0.4–0.5". */
  bucket: string;
  /** Mean predicted probability of samples in this bucket. */
  avgPredicted: number;
  /** Empirical rate of the positive outcome in this bucket. */
  actualRate: number;
  /** Number of samples in this bucket. */
  count: number;
}

/** Result of evaluating a trained model on the validation partition. */
export interface EvaluationResult {
  modelName: string;
  numSamples: number;

  logLoss: PointWithCI;
  brier: PointWithCI;
  /** Top-1 accuracy (no CI; rough sanity check). */
  accuracy: number;

  calibration: CalibrationBucket[];

  /** Comparison vs the market-implied baseline (always computed). */
  vsBaseline: {
    logLossDelta: PointWithCI;
    brierDelta: PointWithCI;
    significant: boolean;
  };

  /** Records that the user's `predict()` threw on. */
  failedRecords: Array<{ recordIndex: number; error: string }>;
}

/** Action returned by the user's decision function. */
export type DecisionAction = 'BACK' | 'LAY' | 'SKIP';

/** A single simulated bet. */
export interface SimulatedBet {
  recordIndex: number;
  recordSummary: string;
  predictedP: number;
  marketP: number;
  decision: DecisionAction;
  stake: number;
  pnl: number;
  outcome: 0 | 1;
}

/** Result of running the full pipeline over the betting partition. */
export interface SimulationResult {
  totalPnL: PointWithCI;
  numBets: number;
  numSkipped: number;
  hitRate: PointWithCI;
  /** Closing line value: mean log-ratio of model probability vs market probability over taken bets. */
  clv: PointWithCI;
  /** Cumulative P&L points along the timeline. */
  pnlCurve: Array<{ at: string; cumulative: number }>;
  bets: SimulatedBet[];
  /** Baseline comparison: a parallel simulation with the market-implied model. */
  baselineComparison: {
    totalPnL: number;
    numBets: number;
    clv: number;
  };
  failedRecords: Array<{ recordIndex: number; error: string }>;
}

/** Single entry in a pipeline's activity log. */
export interface ActivityEntry {
  at: string;
  kind: 'conversion' | 'prediction' | 'decision' | 'simulation' | 'edit' | 'system';
  message: string;
  /** Optional structured payload for richer UI display. */
  details?: Record<string, unknown>;
}

/** Three-way partition of records by date. */
export interface PartitionedRecords {
  /** Records before splitValue, minus the chronologically last 20% (used to fit the model). */
  training: UnknownRecord[];
  /** Last 20% (chronologically) of records before splitValue (used for evaluation metrics). */
  validation: UnknownRecord[];
  /** Records on or after splitValue (used purely for simulation). */
  betting: UnknownRecord[];
}
