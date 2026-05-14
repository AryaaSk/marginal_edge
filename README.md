# Betfair Edge

An **educational testbed** for the question:

> Can your model beat a betting market?

Build a pipeline. Train a predictor. Simulate the bets. See whether you
would have made money — and, just as importantly, learn the math of *why
the answer is usually no*.

The framework is **domain-agnostic** — every domain-specific detail
(record shape, what counts as the outcome, what odds to use) lives in
user code per-pipeline. The bundled example pipelines demonstrate the
framework for one specific domain (Premier League football, Liverpool
match outcomes) by way of working example.

## Quick start

```bash
git clone <this repo>
cd betfair-edge
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On first launch the
bundled seed data is copied into `~/.betfair-edge/` and you'll see five
pre-executed example pipelines (market baseline, toy edge, three
deliberately-bad variants) ready to inspect.

**That's it.** No API keys to set up, no data to fetch, no manual build
step.

## What's in the box

- **One example pipeline** — `Liverpool wins (example)` — pre-executed with a
  toy-edge model (small home-advantage + recent-form + per-opponent lift).
  Places 71 bets in the simulation window with positive CLV but roughly
  flat P&L — a real teaching example of *signal vs variance*. Duplicate
  it and start editing.
- **Ten Premier League season CSVs** from football-data.co.uk
  (2015-16 through 2024-25) with Betfair Exchange closing odds.
- **Seven-chapter `/learn` track** with full math derivations rendered via
  KaTeX.
- **In-browser code editors** (Monaco, light theme) for the prediction
  and decision models — duplicate the example, edit either, and the
  framework re-runs only what's gone stale.

## Walk through the example

1. Open `Liverpool wins (example)` from the dashboard.
2. Click through the five pipeline stages:
   - **Event** — what we're predicting, how the data is split
   - **Data** — the conversion prompt and extractors
   - **Prediction** — train the model, see log loss + calibration
   - **Decision** — the BACK/LAY/SKIP rule with threshold + commission
   - **Simulation** — P&L curve, hit rate, CLV
3. Hit **Duplicate** to fork it.
4. On the new copy, edit `predictionCode` (try `return 0.9;` — see the
   simulation collapse).
5. Multi-select both pipelines on the dashboard and click **Compare** to
   see them side by side.

## Build your own pipeline

1. Click **+ New pipeline** on the dashboard.
2. Select raw data items, pick a split date, set a name.
3. Edit the conversion prompt to describe what records you want.
4. Run the conversion (sample first, then full).
5. Write your prediction code. Train + evaluate.
6. Write your decision code. Test it on the synthetic grid.
7. Run the simulation. Look at CLV before P&L.

Stuck? Read [`/learn`](http://localhost:3000/learn) — seven short
chapters on what it means to beat a market.

## Rebuilding the seed

If you want to refresh the bundled data (e.g. after editing the default
code templates in `lib/codeTemplates/`):

```bash
npm run rebuild-seed
```

This refetches the CSVs from football-data.co.uk and re-runs all five
example pipelines deterministically (fixed bootstrap seed = 42).

## Architecture

```
app/                         Next.js App Router pages + API routes
  page.tsx                   Dashboard
  pipelines/[id]/…           Five pipeline stages
  learn/                     Seven-chapter educational track
  raw/                       Raw data browser
  compare/                   Multi-pipeline P&L comparison
  api/                       Route handlers
components/                  Shared UI (Monaco editor, charts, metrics)
lib/
  domain/                    Core types
  storage/                   RawDataStore + PipelineStore interfaces
  caching/                   Content-hash utility (SHA-256)
  execution/                 vm.Script runner, claude -p runner, orchestrator
  evaluation/                Bootstrap CIs, metrics, partitioning, P&L sim
  codeTemplates/             Default code that ships with every new pipeline
seed/
  raw/                       10 Premier League season CSVs (~1.5 MB)
  pipelines/                 5 pre-executed example pipelines
scripts/
  fetch-seed-data.ts         Downloads CSVs from football-data.co.uk
  build-example-pipelines.ts Pre-executes the five example pipelines
tests/                       Vitest unit + integration tests (61 tests)
```

### What the framework provides (domain-agnostic)

- Raw data storage + UI
- Pipeline lifecycle + content-hash caching of every cached artifact
- Conversion runner that shells out to `claude -p` and parses JSON output
- JS code execution via Node `vm.Script` with timeouts and per-record try/catch
- Three-way partitioning (train / validation / betting) by a user-named date field
- Evaluation metrics with bootstrap 95% confidence intervals
- Back/lay/skip P&L computation with commission
- CLV computation
- Activity log per pipeline
- SSE-streamed progress for long-running operations

### What each pipeline declares (domain-specific)

```typescript
interface PipelineConfig {
  name: string;
  rawDataIds: string[];
  splitField: string;         // e.g. "date"
  splitValue: string;         // e.g. "2022-08-01"
  conversionPrompt: string;   // Markdown — describes raw → records
  outcomeExtractor: string;   // JS: record → 0 | 1
  oddsExtractor: string;      // JS: record → decimal odds
  recordSummaryExtractor?: string;
  predictionCode: string;     // JS: train(records), predict(record) → number
  decisionCode: string;       // JS: decide(prediction, record, config) → action
  decisionConfig: Record<string, unknown>;
}
```

The framework enforces only two contracts: conversion output must include
the `splitField`, and decisions must use `'BACK' | 'LAY' | 'SKIP'` with a
numeric stake.

## Tests

```bash
npm test
```

61 tests across:
- `inputHash` determinism + key-order invariance
- `bootstrap` CI coverage on known Gaussians
- log loss / Brier / calibration math
- three-way partition edge cases
- back/lay/skip P&L math + commission + per-record error capture
- `vm.Script` sandbox isolation
- end-to-end pipeline orchestration

## Production deployment notes

This project is **single-user, local-only** as currently shipped. To
deploy publicly:

1. Sandbox user code more tightly. `vm.Script` is OK locally but not
   safe for arbitrary user code on a shared server. Switch to
   `isolated-vm` or run user code in a Web Worker with strict memory /
   CPU caps.
2. Replace `LocalRawDataStore` / `LocalPipelineStore` with a hosted
   backend (Vercel Blob, Supabase, S3). The interfaces in
   `lib/storage/types.ts` are designed to make this a one-file swap.
3. Add authentication.
4. Add cost telemetry for `claude -p` invocations.

## License

MIT — see [LICENSE](LICENSE).
