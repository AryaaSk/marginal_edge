// =========================================================================
// PREDICTION MODEL — the contract
//
// The framework calls:
//   1. train(records)  ONCE, passing all training records (with `outcome`
//      field already attached by the framework via the outcomeExtractor).
//      Use this to fit any model state you need to keep.
//
//   2. predict(record) PER RECORD on the validation partition (for metrics)
//      and on the betting partition (for simulation). Return a probability
//      in [0, 1].
//
// State persists between calls via the top-level `let state` binding.
// =========================================================================

// The market-implied baseline: a model that simply agrees with the market.
// By definition, this model has zero edge — your real model must beat its
// log loss to be useful.
//
// To try your own model, replace the body of `predict` below. A few simple
// starting ideas:
//
//   • Home advantage:
//       const lift = record.teamAIsHome ? 0.04 : -0.02;
//       return Math.max(0, Math.min(1, 1 / record.closingOddsTeamAWin + lift));
//
//   • Elo / recent-form: use `train` to compute Elo ratings or rolling form,
//     store them in `state`, and use them in `predict`.

let state = {};

export function train(records) {
  // No training needed for the market baseline.
  state.numTrainingRecords = records.length;
}

export function predict(record) {
  // record.closingOddsTeamAWin is the closing market price for the target
  // outcome. The market's implied probability is 1 / odds.
  const odds = record.closingOddsTeamAWin;
  if (typeof odds !== 'number' || odds <= 1) return 0.5;
  return 1 / odds;
}
