// outcomeExtractor: returns 1 if the target event happened, 0 otherwise.
//
// Used by the framework to:
//   • Build training labels (the prediction model is trained to predict
//     these 0/1 outcomes)
//   • Compute evaluation metrics (log loss, Brier, calibration)
//   • Compute back/lay P&L given the user's decision and stake
//
// For the Liverpool example: the target event is "Liverpool wins this game",
// so we return 1 iff Liverpool scored more goals than the opponent.
export function extractOutcome(record) {
  return record.teamAGoals > record.teamBGoals ? 1 : 0;
}
