# Conversion prompt — Liverpool-to-win Match Odds

You are reading historical English Premier League match data in CSV form
(football-data.co.uk format). Each row is one match.

For every row where Liverpool played, emit ONE JSON object with these
fields. **Always** orient the record from Liverpool's perspective —
"teamA" must always be "Liverpool":

```
{
  "id":                       "<season-code>-<row date in YYYY-MM-DD>-<HomeTeam>-<AwayTeam>",
  "date":                     "<YYYY-MM-DD>",                    // converted from dd/mm/yy
  "teamA":                    "Liverpool",
  "teamB":                    "<the opponent, never Liverpool>",
  "teamAIsHome":              true | false,
  "teamAGoals":               <integer goals Liverpool scored>,
  "teamBGoals":               <integer goals opponent scored>,
  "closingOddsTeamAWin":      <decimal odds for Liverpool to win>,
  "closingOddsDraw":          <decimal odds for the draw>,
  "closingOddsTeamBWin":      <decimal odds for the opponent to win>
}
```

**Odds source priority** (use the first that is present and non-empty):
1. `BFECH`/`BFECD`/`BFECA` (Betfair Exchange Closing) — preferred
2. `PSCH`/`PSCD`/`PSCA` (Pinnacle Closing)
3. `B365CH`/`B365CD`/`B365CA` (Bet365 Closing)
4. `B365H`/`B365D`/`B365A` (Bet365 pre-match)

Important orientation rule:
- If Liverpool was the home team (`HomeTeam == "Liverpool"`), then:
  - `closingOddsTeamAWin` = home-win odds (BFECH / PSCH / etc.)
  - `closingOddsTeamBWin` = away-win odds
  - `teamAIsHome` = true
- If Liverpool was the away team (`AwayTeam == "Liverpool"`), then:
  - `closingOddsTeamAWin` = away-win odds (BFECA / PSCA / etc.)
  - `closingOddsTeamBWin` = home-win odds
  - `teamAIsHome` = false

Skip rows where Liverpool did not play, where the result columns (FTHG/FTAG)
are missing, or where no usable odds source is present.
