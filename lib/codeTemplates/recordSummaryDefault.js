// recordSummaryExtractor: short human-readable label per record. Used only
// for UI display in the sequential reveal and bet table.
export function extractRecordSummary(record) {
  const fixture = record.teamAIsHome
    ? record.teamA + ' vs ' + record.teamB
    : record.teamB + ' vs ' + record.teamA;
  return record.date + ' — ' + fixture;
}
