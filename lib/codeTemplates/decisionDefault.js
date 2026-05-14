// =========================================================================
// DECISION MODEL — the contract
//
// The framework calls `decide(prediction, record, config)` for every record
// in the betting partition. You return an action and a stake. The framework
// applies the action against the actual outcome to compute P&L and CLV.
//
//   prediction:  { p: number }              — your prediction model's output
//   record:      same shape as your conversion produced
//   config:      free-form object you set on Page 1 (decisionConfig)
//
//   Return:      { action: 'BACK' | 'LAY' | 'SKIP', stake: number }
// =========================================================================
//
// The default rule is the classic threshold strategy:
//
//   1. Convert your `p` to predicted decimal odds O = 1 / p.
//   2. Let the market odds be M.
//      • If O < M · (1 − threshold) — you think the true odds are tighter
//        than the market is offering → market is generous → BACK.
//      • If O > M · (1 + threshold) — you think the true odds are wider
//        than the market is offering → market is too short → LAY.
//      • Otherwise: SKIP.
//
//   The threshold absorbs noise, commission, and the bid/ask spread.
//
//   `config.defaultStake` is used as the fixed stake. Easy upgrade: replace
//   with fractional Kelly:
//
//       const edge = p * M - 1;             // expected return per £1 backed
//       const kellyFraction = edge / (M - 1);
//       const stake = Math.max(0, kellyFraction * config.bankroll * 0.25);
//
//   The 0.25 is "quarter Kelly", a common defensive choice against model
//   uncertainty.

export function decide(prediction, record, config) {
  const p = prediction.p;
  const M = record.closingOddsTeamAWin;
  if (typeof p !== 'number' || typeof M !== 'number' || M <= 1) {
    return { action: 'SKIP', stake: 0 };
  }
  if (p <= 0 || p >= 1) return { action: 'SKIP', stake: 0 };

  const O = 1 / p;                                    // your "fair" odds
  const threshold = Number(config.threshold ?? 0.05); // 5% margin by default
  const stake = Number(config.defaultStake ?? 1);

  if (O < M * (1 - threshold)) {
    // market is offering odds wider than your fair — generous to backer
    return { action: 'BACK', stake };
  }
  if (O > M * (1 + threshold)) {
    // market is offering odds tighter than your fair — generous to layer
    return { action: 'LAY', stake };
  }
  return { action: 'SKIP', stake: 0 };
}
