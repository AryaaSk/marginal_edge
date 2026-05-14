/**
 * Content for each /learn chapter. Light-markup format rendered by
 * `app/learn/[chapter]/page.tsx`:
 *
 *   - `## Heading` for section headings
 *   - Plain paragraphs separated by blank lines
 *   - `- item` for unordered lists
 *   - `1. item` for ordered lists
 *   - ``` fenced code blocks ```
 *   - Tables with `| a | b |` plus a `|---|---|` separator
 *   - `$...$` for inline KaTeX math
 *   - `$$...$$` lines for display math
 *   - **bold** and *italic*
 *   - Backtick `code` for inline code
 */

export interface Chapter {
  slug: string;
  title: string;
  subtitle: string;
  body: string;
  next?: string;
  prev?: string;
}

export const CHAPTERS: Chapter[] = [
  {
    slug: 'back-lay',
    title: 'Back, lay, and matched markets',
    subtitle: 'How a two-sided exchange actually works — and the “stake vs liability” trap.',
    next: 'odds-and-probability',
    body: `
## What an exchange does

A traditional bookmaker sets prices and takes one side of every bet. A betting exchange is a marketplace: anyone can post a price, anyone can take it. Every bet has exactly two sides.

- **Back** — "I bet this event WILL happen."
- **Lay** — "I bet this event WILL NOT happen."

When a back and a lay meet at the same odds and stake, they match. One side wins the other's money when the outcome is known.

## The trap: stake vs liability

When you back £10 at odds 2.5, your maximum loss is £10 (your stake).

When you *lay* £10 at odds 2.5, your maximum loss is **£15**, not £10. The "£10" you laid is the size of the bet you accepted — the backer's stake. If you lose (the event happens), you pay them their winnings, which is $\\text{stake} \\times (O - 1) = 10 \\times 1.5 = 15$.

That £15 is your **liability**, and it's what the exchange ring-fences from your balance when the bet is matched. The £10 in "lay £10" is the contract size, not the risk.

Read the liability number, not the stake.

## Symmetry

| Side | Locked | If event happens | If it doesn't |
|---|---|---|---|
| Back £10 @ 2.5 | £10 | +£15 | −£10 |
| Lay £10 @ 2.5 | £15 | −£15 | +£10 |

Mirror images. Whatever one side wins, the other loses, exactly.
`,
  },
  {
    slug: 'odds-and-probability',
    title: 'Odds and implied probability',
    subtitle: 'Decimal odds, $p = 1/O$, and what the overround tells you.',
    prev: 'back-lay',
    next: 'edge-equation',
    body: `
## Decimal odds

A decimal odd $O$ means: stake £1, get back £$O$ total if you win (your £1 plus £$O - 1$ of profit).

So odds 2.5 = "I win £1.5 in profit per £1 staked, if the event happens."

## Implied probability

If the bet is fair (zero edge to either side):

$$
\\mathbb{E}[\\text{profit per £1}] = p(O - 1) - (1 - p) \\cdot 1 = pO - 1
$$

Setting that to zero: $pO = 1$, i.e. $p = 1/O$. **A decimal odd is just the inverse of an implied probability.** The market price encodes a probability estimate.

## Overround

If you sum implied probabilities across all selections of a market, you typically get more than 100%. That difference is the **overround**: the bookmaker's spread, the implicit edge they charge.

On an exchange like Betfair the overround is small — often under 1.5% on liquid markets — because there's no central bookmaker taking a cut beyond a small commission.

When the book is two-sided (a "back" price and a "lay" price with a gap between them), the implied probability sits inside the spread. The midpoint is the conventional best estimate of "what the market actually believes."
`,
  },
  {
    slug: 'edge-equation',
    title: 'The edge equation',
    subtitle: 'Back when your $p > 1/O$. Lay when your $p < 1/O$. One piece of algebra.',
    prev: 'odds-and-probability',
    next: 'calibration-vs-accuracy',
    body: `
## Where edge comes from

Bet £1 to back an event at decimal odds $O$. Your model says the true probability is $p$. Then:

$$
\\mathbb{E}[\\text{profit per £1}] = p(O - 1) - (1 - p) \\cdot 1 = pO - 1
$$

Positive iff $pO > 1$, i.e. $p > 1/O$. So:

- **Back** is +EV iff your $p$ exceeds the implied market probability $1/O$.
- **Lay** is +EV iff your $p$ is below $1/O$.

That's the whole edge story in one inequality.

## The decision rule with a safety margin

In practice you also have:

- **Commission** on net winnings (Betfair Exchange ~5%).
- **Model noise** — your estimate of $p$ has error.
- **Bid/ask spread** — back at the lay-side price, lay at the back-side price.

So a real-world rule adds a **threshold** $t$:

$$
\\text{back when}\\quad O_{\\text{your}} < O_{\\text{market}} (1 - t),
\\qquad
\\text{lay when}\\quad O_{\\text{your}} > O_{\\text{market}} (1 + t)
$$

This is exactly the default \`decide()\` function in every pipeline. The threshold (typically 3–8%) buys robustness at the cost of fewer trades.

## You can never be +EV on both sides at once

For backing to be +EV: $O_{\\text{your}} < O_{\\text{back}}$ (best back price).
For laying to be +EV: $O_{\\text{your}} > O_{\\text{lay}}$ (best lay price).

But $O_{\\text{back}} < O_{\\text{lay}}$ by construction (the spread). So at most one of those inequalities holds at any time. Tighter spreads = wider window for either decision; thicker spreads (illiquid markets) = harder to find +EV.
`,
  },
  {
    slug: 'calibration-vs-accuracy',
    title: 'Calibration vs accuracy',
    subtitle: 'A model that says 60% must actually win 60% of the time. Accuracy lies.',
    prev: 'edge-equation',
    next: 'clv-vs-pnl',
    body: `
## Why accuracy lies to you

Imagine a model that predicts "70% chance Liverpool wins" for every Liverpool match. If Liverpool actually wins 70% of those matches, the model is perfectly **calibrated** — even though it has zero per-game predictive power. Accuracy is 70% (right ≈70% of the time), which sounds good, but a model that always says 0.7 is useless for betting because it never diverges from a constant.

What matters for betting isn't being "right" in a top-1 sense. It's whether your probabilities are **well-calibrated** *and* whether they differ from the market's in the right direction.

## Log loss: the metric that matters

For binary outcomes:

$$
\\ell(p, y) = -\\bigl[\\, y \\log p + (1 - y) \\log(1 - p) \\,\\bigr]
$$

where $y \\in \\{0, 1\\}$ is the actual outcome. Lower is better. Importantly:

- Predicting confidently in the wrong direction ($p = 0.99,\\ y = 0$) is penalised heavily.
- Predicting confidently in the right direction ($p = 0.99,\\ y = 1$) gets credit.
- Predicting 0.5 always gives $\\log 2 \\approx 0.69$ — the no-information baseline.

A model with edge consistently scores **lower** log loss than the market-implied baseline (which in this framework is $1/O$).

## The calibration plot

Bucket your predictions into 10 bins. For each bin, compare the mean predicted probability to the empirical positive rate. A perfectly calibrated model has the plot's points on the diagonal $y = x$.

A model that's miscalibrated but has signal still has predictive power — but you need to recalibrate before betting on it.
`,
  },
  {
    slug: 'clv-vs-pnl',
    title: 'CLV vs P&L',
    subtitle: 'Signal vs variance. Look at CLV first, P&L second.',
    prev: 'calibration-vs-accuracy',
    next: 'pipeline-flow',
    body: `
## Why P&L alone can fool you

Over a handful of bets, P&L is dominated by variance, not edge. A +5% edge model can lose money over 100 bets if the dice land wrong; a $-5\\%$ edge model can luck into a profit. Don't trust short-run P&L to tell you whether the model has signal.

## Closing line value

The trader's preferred metric is **closing line value (CLV)**: did you bet at a better price than the closing line? Over many bets, positive average CLV is direct evidence that your model was on the favourable side of the price.

In this framework, since we bet at the closing line, we approximate CLV as the mean log-ratio of the model's probability vs the market's:

$$
\\text{CLV} = \\frac{1}{N}\\sum_{i = 1}^{N}
\\begin{cases}
\\log\\dfrac{p_{\\text{model},i}}{p_{\\text{market},i}} & \\text{if BACK} \\\\[6pt]
\\log\\dfrac{1 - p_{\\text{model},i}}{1 - p_{\\text{market},i}} & \\text{if LAY}
\\end{cases}
$$

Positive CLV = consistent direction toward the favourable side.

## Reading P&L and CLV together

- **Positive CLV, positive P&L** — strong evidence of real edge.
- **Positive CLV, negative P&L** — edge exists but you're unlucky on this sample. Trust the model; place more bets.
- **Negative CLV, positive P&L** — lucky variance. The model has anti-edge; the profit will evaporate.
- **Negative CLV, negative P&L** — model is worse than the market. Do not deploy.

Look at CLV first. Look at P&L second.
`,
  },
  {
    slug: 'pipeline-flow',
    title: 'How a pipeline works',
    subtitle: 'Five stages, two pieces of user code, one universal split.',
    prev: 'clv-vs-pnl',
    next: 'methodology',
    body: `
## Five stages

Each pipeline runs from "what do you believe you can predict" to "how much would you have made":

1. **Event** — pick what you're predicting (e.g. Liverpool to win), the universal split date, and any free-form decision config.
2. **Data** — pick raw data IDs, write a Claude conversion prompt, and write the two extractors (\`extractOutcome\` and \`extractOdds\`) that tell the framework how to read canonical quantities from your record shape.
3. **Prediction model** — write \`train(records)\` and \`predict(record)\`. Train on the training partition, evaluate on the validation partition.
4. **Decision model** — write \`decide(prediction, record, config)\`. Returns BACK / LAY / SKIP and stake.
5. **Simulation** — framework runs prediction → decision over the betting partition, computes P&L (with commission), CLV, hit rate.

## Caching by content hash

Every cached artifact carries an \`inputHash\` — SHA-256 of all the inputs that produced it. When you edit any upstream input (the prompt, your code, the raw data), downstream hashes change and the UI marks them *stale*. You re-run only what's actually out of date.

## Domain separation

The framework knows only generic concepts: pipelines, code execution, evaluation metrics, back/lay/skip P&L. Every domain-specific detail — record shape, what counts as the outcome, what odds to use — lives in user code per-pipeline. The same framework can score football, basketball, NFL spreads, or non-sports markets without any framework change.
`,
  },
  {
    slug: 'methodology',
    title: 'Methodology — train / validation / test',
    subtitle: 'Why iterating against the betting partition silently lies to you.',
    prev: 'pipeline-flow',
    body: `
## The trap: test-set snooping

If you iterate on your prediction code while watching log loss on the same data you later run the simulation on, you're optimising against your test set. The model will look better than it is, because you've been *selecting* the model that fits *that particular* data.

It's a well-known statistical pitfall. In production you typically see worse performance than the backtest, sometimes catastrophically worse.

## The fix: three partitions

This framework slices structured records into **three** partitions, all by the same universal split date:

- **Training** — the first 80% (chronologically) of pre-split records. The model fits this.
- **Validation** — the last 20% of pre-split records. Evaluation metrics (log loss, Brier, calibration) are computed on this partition. The user iterates \`predictionCode\` while looking at validation metrics.
- **Betting** — records after the split date. The simulation runs on this and only this. Never used for model selection.

You see validation metrics on Page 3 (Prediction). You see betting-set P&L on Page 5 (Simulation). Don't iterate on Page 5's numbers; iterate on Page 3's. That's the discipline.

## When you violate it

Sometimes you will, on purpose: "I want to see if my model would have made money on this exact dataset." Fine, but understand that any "edge" you see is partially noise. The honest test of generalisation is forwards in time: train and validate on history, simulate on a later period, then take the strategy live and measure CLV in real money. If real-money CLV matches the backtest, you have something real.
`,
  },
];

export const BY_SLUG: Record<string, Chapter> = Object.fromEntries(
  CHAPTERS.map((c) => [c.slug, c]),
);
