#!/usr/bin/env tsx
/**
 * Build-time helper: authors and pre-executes the five example pipelines,
 * writing all cached artifacts into `seed/pipelines/<id>/`.
 *
 * Five pipelines:
 *   1. example-liverpool                  — market-implied baseline
 *   2. example-liverpool-baseline         — explicit baseline (same code; useful for compare view)
 *   3. example-liverpool-bad-overconfident
 *   4. example-liverpool-bad-anti-market
 *   5. example-liverpool-good-toy         — toy model with deliberate edge
 *
 * For seed-time efficiency we deterministically parse the football-data.co.uk
 * CSVs (instead of calling `claude -p`); the resulting `structured.json` has
 * the same shape Claude would produce. Users can still re-run conversion in
 * the app to use Claude.
 *
 *   npm run build-examples
 */

import { promises as fs, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import {
  evaluationInputHash,
  simulationInputHash,
  structuredInputHash,
  bytesHash,
  inputHash as plainHash,
} from '../lib/caching/inputHash.ts';
import { trainAndEvaluate } from '../lib/execution/runPipeline.ts';
import { simulatePipeline } from '../lib/execution/runPipeline.ts';
import {
  defaultConversionPrompt,
  defaultDecisionCode,
  defaultDecisionConfig,
  defaultOddsExtractor,
  defaultOutcomeExtractor,
  defaultPredictionCode,
  defaultRecordSummary,
} from '../lib/codeTemplates/index.ts';
import type { PipelineConfig, UnknownRecord } from '../lib/domain/types.ts';

const REPO = process.cwd();
const SEED_RAW = join(REPO, 'seed', 'raw');
const SEED_PIPELINES = join(REPO, 'seed', 'pipelines');

interface SeedManifest {
  items: Array<{
    id: string;
    filename: string;
    source: string;
    type: string;
    description: string;
    tags: string[];
    fetchedAt?: string;
  }>;
}

function parseCsvLine(line: string): string[] {
  return line.split(',').map((s) => s.trim());
}
function parseCsv(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length < 2) return [];
  const header = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const row: Record<string, string> = {};
    header.forEach((col, i) => {
      row[col] = values[i] ?? '';
    });
    return row;
  });
}
function parseDate(raw: string): string {
  const parts = raw.split('/');
  if (parts.length !== 3) return raw;
  const [d, m, y] = parts;
  let year = parseInt(y, 10);
  if (year < 100) year += year < 50 ? 2000 : 1900;
  return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}
function pickClosingOdds(row: Record<string, string>): { h: number; d: number; a: number } | null {
  const prefs: [string, string, string][] = [
    ['BFECH', 'BFECD', 'BFECA'], // Betfair Exchange Closing
    ['PSCH', 'PSCD', 'PSCA'],   // Pinnacle Closing
    ['B365CH', 'B365CD', 'B365CA'], // Bet365 Closing
    ['B365H', 'B365D', 'B365A'],   // Bet365 pre-match
  ];
  for (const [hk, dk, ak] of prefs) {
    const h = parseFloat(row[hk]);
    const d = parseFloat(row[dk]);
    const a = parseFloat(row[ak]);
    if (Number.isFinite(h) && Number.isFinite(d) && Number.isFinite(a)) return { h, d, a };
  }
  return null;
}

function buildLiverpoolRecords(rows: Record<string, string>[], season: string): UnknownRecord[] {
  const out: UnknownRecord[] = [];
  for (const r of rows) {
    if (r.HomeTeam !== 'Liverpool' && r.AwayTeam !== 'Liverpool') continue;
    const fthg = parseInt(r.FTHG, 10);
    const ftag = parseInt(r.FTAG, 10);
    if (!Number.isFinite(fthg) || !Number.isFinite(ftag)) continue;
    const odds = pickClosingOdds(r);
    if (!odds) continue;
    const teamAIsHome = r.HomeTeam === 'Liverpool';
    const teamB = teamAIsHome ? r.AwayTeam : r.HomeTeam;
    out.push({
      id: `${season}-${parseDate(r.Date)}-${r.HomeTeam}-${r.AwayTeam}`,
      date: parseDate(r.Date),
      teamA: 'Liverpool',
      teamB,
      teamAIsHome,
      teamAGoals: teamAIsHome ? fthg : ftag,
      teamBGoals: teamAIsHome ? ftag : fthg,
      closingOddsTeamAWin: teamAIsHome ? odds.h : odds.a,
      closingOddsDraw: odds.d,
      closingOddsTeamBWin: teamAIsHome ? odds.a : odds.h,
    });
  }
  return out;
}

/**
 * The bundled seed ships exactly ONE pipeline so a fresh clone is clean.
 * Users can duplicate / edit it, and `npm run rebuild-seed` regenerates it
 * deterministically.
 *
 * We use a toy-edge model (home advantage + recent form + per-opponent lift)
 * because it shows the framework actually doing something — places bets,
 * produces an interesting P&L curve, and the code itself is a tiny tutorial
 * for how to extend the market baseline.
 */
const VARIANT_PREDICTION_CODE: Record<string, string> = {
  'example-liverpool': `
// A toy model with a small deliberate edge — meant as a tutorial, not a winning strategy.
//
// Idea: take the market's implied probability, then nudge it up if Liverpool is at home
// and nudge it further by historical record against the specific opponent and recent form.
// Over many games this slightly improves calibration vs. the raw market.
//
// We maintain rolling state in train() and use it in predict().
let state = { formByOpp: new Map(), recentLiverpoolForm: 0.5 };

export function train(records) {
  // Compute a simple rolling win-rate as a proxy for "current form".
  state.recentLiverpoolForm = 0.5;
  const window = 10;
  const last = records.slice(-window);
  if (last.length === 0) return;
  const wins = last.filter(r => r.outcome === 1).length;
  state.recentLiverpoolForm = wins / last.length;

  // Per-opponent historical win rate. Capped to at most ±0.05 lift to avoid silly extrapolation.
  for (const r of records) {
    const cur = state.formByOpp.get(r.teamB) || { n: 0, w: 0 };
    cur.n += 1;
    if (r.outcome === 1) cur.w += 1;
    state.formByOpp.set(r.teamB, cur);
  }
}

export function predict(record) {
  if (!record.closingOddsTeamAWin || record.closingOddsTeamAWin <= 1) return 0.5;
  const marketP = 1 / record.closingOddsTeamAWin;

  // Home-advantage lift: tiny, asymmetric.
  const homeLift = record.teamAIsHome ? 0.02 : -0.01;

  // Opponent-specific historical edge.
  const opp = state.formByOpp.get(record.teamB);
  let oppLift = 0;
  if (opp && opp.n >= 4) {
    const winRate = opp.w / opp.n;
    // Compare to a generic 0.65 prior for Liverpool against arbitrary opponents.
    oppLift = Math.max(-0.05, Math.min(0.05, winRate - 0.65));
  }

  // Pull-toward-recent-form, small weight.
  const formLift = (state.recentLiverpoolForm - 0.65) * 0.1;

  const p = marketP + homeLift + oppLift + formLift;
  return Math.max(0.01, Math.min(0.99, p));
}
`.trim(),
};

const VARIANT_LABELS: Record<string, string> = {
  'example-liverpool': 'Probability that Liverpool wins a game',
};

async function main() {
  if (!existsSync(join(SEED_RAW, 'index.json'))) {
    throw new Error('seed/raw/index.json missing — run `npm run fetch-seed` first');
  }
  const manifest = JSON.parse(
    await fs.readFile(join(SEED_RAW, 'index.json'), 'utf-8'),
  ) as SeedManifest;

  // Parse all PL CSVs once, build the unified Liverpool records.
  const allRecords: UnknownRecord[] = [];
  for (const item of manifest.items) {
    const csv = await fs.readFile(join(SEED_RAW, item.filename), 'utf-8');
    const rows = parseCsv(csv);
    const season = (item.tags.find((t) => t.startsWith('season-')) ?? 'unknown').replace(
      'season-',
      '',
    );
    const records = buildLiverpoolRecords(rows, season);
    allRecords.push(...records);
  }
  allRecords.sort((a, b) => (a.date as string).localeCompare(b.date as string));
  console.log(`Built ${allRecords.length} Liverpool records from ${manifest.items.length} seasons`);

  // The conversion prompt (same for all examples) — we use the default which
  // already describes the Liverpool extraction precisely.
  const conversionPrompt = defaultConversionPrompt();

  // Compute raw content hashes from the actual CSV bytes — so the seed
  // structured.json's inputHash will match what the running app would compute.
  const rawContentHashes: Record<string, string> = {};
  for (const item of manifest.items) {
    const buf = await fs.readFile(join(SEED_RAW, item.filename));
    rawContentHashes[item.id] = bytesHash(buf);
  }

  const rawIds = manifest.items.map((i) => i.id);
  const structuredHash = structuredInputHash({
    rawDataIds: rawIds,
    conversionPrompt,
    rawContentHashes,
  });

  for (const variantId of Object.keys(VARIANT_PREDICTION_CODE)) {
    const config: PipelineConfig = {
      name: VARIANT_LABELS[variantId],
      rawDataIds: rawIds,
      splitField: 'date',
      splitValue: '2022-08-01',
      conversionPrompt,
      outcomeExtractor: defaultOutcomeExtractor(),
      oddsExtractor: defaultOddsExtractor(),
      recordSummaryExtractor: defaultRecordSummary(),
      predictionCode: VARIANT_PREDICTION_CODE[variantId],
      decisionCode: defaultDecisionCode(),
      decisionConfig: defaultDecisionConfig(),
    };

    const dir = join(SEED_PIPELINES, variantId);
    await fs.mkdir(dir, { recursive: true });

    // Persist a Pipeline envelope at config.json — same shape the runtime expects.
    const pipelineEnvelope = {
      id: variantId,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      config,
    };
    await fs.writeFile(join(dir, 'config.json'), JSON.stringify(pipelineEnvelope, null, 2));
    await fs.writeFile(join(dir, 'status.json'), JSON.stringify({ stage: 'idle' }, null, 2));

    // structured.json
    await fs.writeFile(
      join(dir, 'structured.json'),
      JSON.stringify(
        {
          inputHash: structuredHash,
          computedAt: '2026-01-01T00:00:00.000Z',
          body: allRecords,
        },
        null,
        2,
      ),
    );

    // evaluation.json
    const evaluation = trainAndEvaluate({
      config,
      structured: allRecords,
      bootstrapSeed: 42,
    });
    const evalHash = evaluationInputHash({
      structuredHash,
      splitField: config.splitField,
      splitValue: config.splitValue,
      outcomeExtractor: config.outcomeExtractor,
      oddsExtractor: config.oddsExtractor,
      predictionCode: config.predictionCode,
    });
    await fs.writeFile(
      join(dir, 'evaluation.json'),
      JSON.stringify(
        { inputHash: evalHash, computedAt: '2026-01-01T00:00:00.000Z', body: evaluation },
        null,
        2,
      ),
    );

    // simulation.json
    const simulation = simulatePipeline({
      config,
      structured: allRecords,
      bootstrapSeed: 42,
    });
    const simHash = simulationInputHash({
      structuredHash,
      evaluationHash: evalHash,
      splitField: config.splitField,
      splitValue: config.splitValue,
      outcomeExtractor: config.outcomeExtractor,
      oddsExtractor: config.oddsExtractor,
      predictionCode: config.predictionCode,
      decisionCode: config.decisionCode,
      decisionConfig: config.decisionConfig,
      recordSummaryExtractor: config.recordSummaryExtractor,
    });
    await fs.writeFile(
      join(dir, 'simulation.json'),
      JSON.stringify(
        { inputHash: simHash, computedAt: '2026-01-01T00:00:00.000Z', body: simulation },
        null,
        2,
      ),
    );

    // activity.log.json: a single seed entry.
    await fs.writeFile(
      join(dir, 'activity.log.json'),
      JSON.stringify({
        at: '2026-01-01T00:00:00.000Z',
        kind: 'system',
        message: `Seed pipeline "${config.name}" built and pre-executed.`,
      }) + '\n',
    );

    console.log(
      `✓ ${variantId.padEnd(40)} bets=${simulation.numBets.toString().padStart(4)} ` +
        `pnl=${simulation.totalPnL.mean.toFixed(2).padStart(7)} ` +
        `clv=${simulation.clv.mean.toFixed(4).padStart(8)} ` +
        `logLoss=${evaluation.logLoss.mean.toFixed(3)} ` +
        `(Δ vs baseline ${evaluation.vsBaseline.logLossDelta.mean.toFixed(3)})`,
    );
  }
}

// Avoid an unused-import warning.
void plainHash;
void dirname;

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
