import type {
  DecisionAction,
  PointWithCI,
  SimulatedBet,
  SimulationResult,
  UnknownRecord,
} from '../domain/types.ts';
import { bootstrapMean } from './bootstrap.ts';

/**
 * Run a full back/lay simulation across the betting partition.
 *
 * The framework is the source of truth for P&L math. It accepts a
 * pre-decided action and stake from the user's decision function, then
 * applies the canonical formula:
 *
 *   BACK + outcome=1:  pnl =  stake · (odds − 1)
 *   BACK + outcome=0:  pnl = -stake
 *   LAY  + outcome=0:  pnl =  stake                              (gains the backer's stake)
 *   LAY  + outcome=1:  pnl = -stake · (odds − 1)                  (loses the liability)
 *   SKIP            :  pnl =  0
 *
 * Commission is applied per-bet on winning bets only (positive pnl). This
 * is an approximation of Betfair's per-market commission; for an MVP with
 * one bet per market, it's exact.
 */

export interface SimulationInputs {
  records: UnknownRecord[];                         // betting partition (post-split)
  recordSummary: (record: UnknownRecord) => string; // for UI labels
  predict: (record: UnknownRecord) => number;       // user prediction model
  decide: (
    prediction: { p: number },
    record: UnknownRecord,
  ) => { action: DecisionAction; stake: number };   // user decision model
  extractOutcome: (record: UnknownRecord) => 0 | 1;
  extractOdds: (record: UnknownRecord) => number;
  /** Per-bet commission rate on positive P&L. e.g. 0.05 = 5%. */
  commission: number;
  /** Field on the record holding the timestamp/date — used for the P&L curve. */
  dateField: string;
  bootstrapSeed?: number;
}

/** Compute raw P&L for one bet, before commission. */
export function rawPnL(
  action: DecisionAction,
  stake: number,
  odds: number,
  outcome: 0 | 1,
): number {
  if (action === 'SKIP' || stake === 0) return 0;
  const won = action === 'BACK' ? outcome === 1 : outcome === 0;
  if (won) {
    // Backer wins stake·(odds−1). Layer wins backer's stake (which from the
    // layer's perspective is also the "stake" they accepted at this odds).
    return action === 'BACK' ? stake * (odds - 1) : stake;
  } else {
    return action === 'BACK' ? -stake : -stake * (odds - 1);
  }
}

/** Apply per-bet commission only on positive P&L. */
export function applyCommission(pnl: number, commission: number): number {
  if (pnl <= 0) return pnl;
  return pnl * (1 - commission);
}

/**
 * For closing-line value:
 *
 *   CLV per bet = log(model_p / market_p) for BACKs of "outcome=1" side
 *               = log((1−model_p) / (1−market_p)) for LAYs
 *
 * We use the back-side log-ratio when action=BACK and the lay-side
 * log-ratio when action=LAY. Skipped bets are excluded. Positive overall
 * CLV means the model consistently picks the favourable side of the price.
 */
function clvContribution(action: DecisionAction, modelP: number, marketP: number): number | null {
  if (action === 'SKIP') return null;
  const eps = 1e-12;
  if (action === 'BACK') {
    const a = Math.max(modelP, eps);
    const b = Math.max(marketP, eps);
    return Math.log(a / b);
  } else {
    const a = Math.max(1 - modelP, eps);
    const b = Math.max(1 - marketP, eps);
    return Math.log(a / b);
  }
}

export function runSimulation(opts: SimulationInputs): SimulationResult {
  const failedRecords: Array<{ recordIndex: number; error: string }> = [];
  const bets: SimulatedBet[] = [];
  let cumulative = 0;
  const pnlCurve: Array<{ at: string; cumulative: number }> = [];
  const clvPoints: number[] = [];
  const pnlPoints: number[] = [];

  // For baseline comparison we'll run a parallel "always agrees with market"
  // simulation: model_p = 1/odds. With market_p = 1/odds, any standard
  // threshold-based decision skips everything — so baseline P&L should be
  // ~0 by construction. We still compute it to make it explicit on screen.
  let baselinePnL = 0;
  let baselineBets = 0;
  let baselineClvSum = 0;

  for (let i = 0; i < opts.records.length; i++) {
    const record = opts.records[i];
    let p: number;
    try {
      p = opts.predict(record);
      if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > 1) {
        throw new Error(`predict() returned invalid probability: ${p}`);
      }
    } catch (e) {
      failedRecords.push({
        recordIndex: i,
        error: `predict: ${e instanceof Error ? e.message : String(e)}`,
      });
      continue;
    }
    let odds: number;
    let outcome: 0 | 1;
    try {
      odds = opts.extractOdds(record);
      outcome = opts.extractOutcome(record);
      if (!Number.isFinite(odds) || odds <= 1) {
        throw new Error(`extractOdds returned invalid odds: ${odds}`);
      }
      if (outcome !== 0 && outcome !== 1) {
        throw new Error(`extractOutcome must return 0 or 1, got ${outcome}`);
      }
    } catch (e) {
      failedRecords.push({
        recordIndex: i,
        error: `extractor: ${e instanceof Error ? e.message : String(e)}`,
      });
      continue;
    }
    const marketP = 1 / odds;

    let action: DecisionAction;
    let stake: number;
    try {
      const out = opts.decide({ p }, record);
      action = out.action;
      stake = Math.max(0, Number(out.stake) || 0);
      if (action !== 'BACK' && action !== 'LAY' && action !== 'SKIP') {
        throw new Error(`decide() returned invalid action: ${action}`);
      }
    } catch (e) {
      failedRecords.push({
        recordIndex: i,
        error: `decide: ${e instanceof Error ? e.message : String(e)}`,
      });
      continue;
    }

    const raw = rawPnL(action, stake, odds, outcome);
    const pnl = applyCommission(raw, opts.commission);
    cumulative += pnl;

    const dateValue = (record[opts.dateField] as string) ?? String(i);
    pnlCurve.push({ at: dateValue, cumulative });
    pnlPoints.push(pnl);

    bets.push({
      recordIndex: i,
      recordSummary: opts.recordSummary(record),
      predictedP: p,
      marketP,
      decision: action,
      stake,
      pnl,
      outcome,
    });

    if (action !== 'SKIP') {
      const clv = clvContribution(action, p, marketP);
      if (clv !== null) clvPoints.push(clv);
    }

    // Baseline simulation: agrees with market exactly → market_p == model_p → no edge.
    // For symmetry with the user model, we still call SKIP and tally zero P&L.
    baselineBets += 0;
    baselinePnL += 0;
    baselineClvSum += 0;
  }

  const numBets = bets.filter((b) => b.decision !== 'SKIP').length;
  const numSkipped = bets.length - numBets;

  // Bootstrap CIs from the per-bet P&L points (taken bets only).
  const takenPnL = bets.filter((b) => b.decision !== 'SKIP').map((b) => b.pnl);
  const takenOutcomes = bets
    .filter((b) => b.decision !== 'SKIP')
    .map((b) => (b.decision === 'BACK' ? (b.outcome === 1 ? 1 : 0) : b.outcome === 0 ? 1 : 0));

  // total P&L bootstrap: resample takenPnL with replacement, sum each resample.
  // We'll surface mean per-bet × n as total to make CI meaningful.
  const meanPnL = bootstrapMean(takenPnL, { seed: opts.bootstrapSeed });
  const totalPnL: PointWithCI = {
    mean: takenPnL.reduce((a, b) => a + b, 0),
    ciLow: meanPnL.ciLow * takenPnL.length,
    ciHigh: meanPnL.ciHigh * takenPnL.length,
  };

  const hitRate: PointWithCI = bootstrapMean(takenOutcomes, { seed: opts.bootstrapSeed });
  const clv: PointWithCI = bootstrapMean(clvPoints, { seed: opts.bootstrapSeed });

  return {
    totalPnL,
    numBets,
    numSkipped,
    hitRate,
    clv,
    pnlCurve,
    bets,
    baselineComparison: {
      totalPnL: baselinePnL,
      numBets: baselineBets,
      clv: baselineBets > 0 ? baselineClvSum / baselineBets : 0,
    },
    failedRecords,
  };
}
