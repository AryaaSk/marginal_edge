# Marginal Edge

> *Can your model beat the market? Build a pipeline. Train a predictor. Simulate the bets. See whether you would have made money.*

An **educational testbed** for systematic market prediction. Domain-agnostic
framework (record shape, outcome, odds — all user code per pipeline) shipped
with one fully-worked example: predicting Liverpool match outcomes against
Betfair Exchange closing prices, ten Premier League seasons deep.

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Marginal Edge dashboard" width="900" />
</p>

## Quick start

```bash
git clone https://github.com/AryaaSk/marginal_edge.git
cd marginal_edge
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On first launch the
bundled seed data is copied into `~/.betfair-edge/` and you'll see one
pre-executed example pipeline ready to inspect.

No API keys. No data to fetch. No manual build step.

## The pipeline, in five stages

Each pipeline runs from "what do you believe you can predict?" to "how
much would you have made?" — five short pages, with two pieces of user
code in the middle.

| Stage | What you do |
|---|---|
| **01 — Event** | State your hypothesis, pick raw data, set the train/test split date |
| **02 — Data** | Write a Markdown conversion prompt + two tiny extractors (outcome, odds) |
| **03 — Prediction** | Write the prediction model in JS. Train + evaluate (log loss, Brier, calibration) |
| **04 — Decision** | Write the back/lay/skip rule. Test it on a live synthetic grid |
| **05 — Simulation** | Run prediction → decision over the betting partition. See P&L, hit rate, CLV |

<p align="center">
  <img src="docs/screenshots/pipeline-simulation.png" alt="Simulation page with P&L curve and metrics" width="900" />
</p>

The example pipeline above shows what every model deserves to see:
total P&L with a bootstrap 95% confidence interval, hit rate, and CLV
(closing line value) — three numbers that let you separate **edge** from
**variance**. In this case: −£0.34 over 71 bets but with positive CLV
(+0.1351). A textbook case of *signal but unlucky on this sample*.

## The math, briefly

Everything the framework does is one piece of algebra and a few honest
metrics. Seven short chapters at [`/learn`](http://localhost:3000/learn)
walk you through it — back/lay mechanics, decimal odds and implied
probability, the edge equation, calibration vs accuracy, CLV vs P&L,
how the pipeline composes, and the train/validation/test methodology.

Math is rendered with KaTeX. Read these and the rest of the app will
make sense.

<p align="center">
  <img src="docs/screenshots/learn.png" alt="Learn chapter index" width="900" />
</p>

## Walk through the example

1. Open `Probability that Liverpool wins a game` from the dashboard.
2. Click through the five stages — every page has a small inline note
   explaining what it's for, with a *Read more →* link out to the
   matching `/learn` chapter for full depth.
3. Hit **Duplicate** to fork the pipeline. Caching is preserved.
4. On the new copy, edit `predictionCode` on the Prediction page (try
   `return 0.9;` and watch the simulation collapse).
5. Multi-select both pipelines on the dashboard and hit **Compare**.

## Build your own pipeline

`+ New pipeline` from the dashboard gives you a blank pipeline with
sensible defaults. Edit the hypothesis (it becomes the title), pick
raw data, set the split date, then walk down the five stages writing
your own conversion prompt and model code.

If you want a domain other than football, just upload new raw data at
`/raw/new` and write a conversion prompt that produces records in
whatever shape your code expects. The framework imposes only two
contracts: conversion output must include the field you nominate as
the split key, and decisions must be `'BACK' | 'LAY' | 'SKIP'` with
a numeric stake.

## Rebuilding the seed

If you want to refresh the bundled data (e.g. after editing default
code templates in `lib/codeTemplates/`):

```bash
npm run rebuild-seed
```

This re-fetches the CSVs from football-data.co.uk and re-runs the
example pipeline deterministically (fixed bootstrap seed = 42).

## Architecture

```
app/                         Next.js App Router (pages + API routes)
  page.tsx                   Dashboard
  pipelines/[id]/…           Five pipeline stages
  learn/                     Seven-chapter educational track
  raw/                       Raw data browser
  compare/                   Multi-pipeline P&L comparison
  api/                       Route handlers
components/                  Shared UI (Monaco editor, charts, metrics, EduBlock)
lib/
  domain/                    Core types
  storage/                   RawDataStore + PipelineStore (local fs)
  caching/                   Content-hash utility (SHA-256)
  execution/                 vm.Script runner, claude -p runner, orchestrator
  evaluation/                Bootstrap CIs, metrics, partitioning, P&L sim
  codeTemplates/             Default code that ships with every new pipeline
seed/
  raw/                       10 Premier League season CSVs (~1.5 MB)
  pipelines/                 One pre-executed example pipeline
scripts/
  fetch-seed-data.ts         Downloads CSVs from football-data.co.uk
  build-example-pipelines.ts Pre-executes the example
tests/                       Vitest unit + integration tests (61 tests)
```

The framework is built so that **every domain-specific detail** lives in
user code per-pipeline. The framework code knows about pipelines,
content-hash caching, code execution, evaluation metrics, and
back/lay/skip P&L — but nothing about football, teams, or record
shapes. Same code path can score basketball spreads, NFL totals, or
non-sports markets without any framework change.

## What it ships with

- **One example pipeline** — `Probability that Liverpool wins a game` —
  pre-executed with a toy-edge model (home advantage + recent form +
  per-opponent lift). 71 bets in the simulation window, positive CLV,
  near-flat P&L — a real teaching example of signal vs variance.
- **Ten Premier League season CSVs** (2015–16 through 2024–25) with
  Betfair Exchange closing odds.
- **Seven-chapter `/learn` track** with full math derivations.
- **In-browser code editors** (Monaco, light theme) for prediction +
  decision models.
- **61 unit + integration tests** covering input-hash determinism,
  bootstrap CI coverage, log loss / Brier / calibration math, three-way
  partitioning, back/lay/skip P&L, the vm.Script sandbox, and
  end-to-end pipeline orchestration.

## Tests

```bash
npm test
```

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
