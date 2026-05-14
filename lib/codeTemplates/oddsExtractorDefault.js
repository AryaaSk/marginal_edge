// oddsExtractor: returns the market's closing decimal odds for the SAME event
// that `extractOutcome` returns 1 for.
//
// Used by the framework to:
//   • Compute market-implied probability (1 / odds) — your model's benchmark
//   • Compute P&L: payout when a back wins is stake · (odds − 1)
//   • Compute Closing Line Value (CLV)
//
// For the Liverpool example: closing odds for "Liverpool wins", from Liverpool's
// perspective. The conversion prompt is responsible for orienting these
// correctly regardless of whether Liverpool was home or away.
export function extractOdds(record) {
  return record.closingOddsTeamAWin;
}
