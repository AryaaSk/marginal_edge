import Link from 'next/link';
import { CHAPTERS } from './chapters';

const STEPS: Array<{
  n: string;
  title: string;
  body: string;
  Icon: React.ComponentType;
}> = [
  {
    n: '01',
    title: 'Pick the event',
    body:
      'Find one specific outcome you believe you can price more accurately than the consensus. “Probability Liverpool wins this match.” Specific, measurable, repeatable.',
    Icon: TargetIcon,
  },
  {
    n: '02',
    title: 'Gather the data',
    body:
      'Every fixture that informs your model and every market price you would have bet against. Lineups, recent form, weather, closing odds — whatever signal you will need.',
    Icon: GridIcon,
  },
  {
    n: '03',
    title: 'Train the predictor',
    body:
      'Given features X, Y, Z, what is the probability Liverpool wins? You are modelling a calibrated number in [0, 1], measured by log loss against held-out history.',
    Icon: CurveIcon,
  },
  {
    n: '04',
    title: 'Pull the betting record',
    body:
      'Every historical occasion the market priced the same event. The actual back / lay book at the moment of decision. The set we are about to ask: would we have made money?',
    Icon: CalendarIcon,
  },
  {
    n: '05',
    title: 'Build the decision rule',
    body:
      'Given your probability p and the market’s decimal odds O, do we BACK, LAY, or SKIP? Market’s belief is 1/O. Bet only when your edge exceeds noise plus commission.',
    Icon: DecisionIcon,
  },
  {
    n: '06',
    title: 'Run the backtest',
    body:
      'Apply prediction → decision across the entire history. Sum the realised P&L. Compare against zero. That is the honest measure of edge.',
    Icon: PnLIcon,
  },
];

export default function LearnIndex() {
  return (
    <>
      {/* HERO */}
      <section
        style={{
          paddingTop: 'var(--space-9)',
          paddingBottom: 'var(--space-6)',
        }}
      >
        <div className="container-app">
          <div className="container-reading">
            <span className="eyebrow" style={{ display: 'block' }}>
              The general principle
            </span>
            <h1
              className="display-2"
              style={{
                marginTop: 'var(--space-4)',
                fontFamily: 'var(--font-serif)',
                fontWeight: 500,
                letterSpacing: '-0.018em',
              }}
            >
              Every market trade follows the same six steps.
            </h1>
            <p
              className="tagline"
              style={{ marginTop: 'var(--space-5)', maxWidth: 640 }}
            >
              Whether you trade sports, equities, weather, or crypto, a systematic edge looks
              the same. Identify, gather, predict, settle.
            </p>
          </div>
        </div>
      </section>

      {/* PROCESS DIAGRAM */}
      <section style={{ paddingTop: 'var(--space-4)', paddingBottom: 'var(--space-6)' }}>
        <div className="container-app">
          <div className="container-reading">
            <ProcessDiagram />
          </div>
        </div>
      </section>

      {/* SIX STEP CARDS */}
      <section style={{ paddingBottom: 'var(--space-7)' }}>
        <div className="container-app">
          <div className="container-reading">
            <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {STEPS.map((s, i) => (
                <li
                  key={s.n}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '52px 1fr 56px',
                    gap: 'var(--space-5)',
                    padding: 'var(--space-5) 0',
                    borderBottom:
                      i < STEPS.length - 1 ? '1px solid var(--border-soft)' : 'none',
                    alignItems: 'start',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-serif)',
                      fontStyle: 'italic',
                      fontSize: 18,
                      color: 'var(--accent)',
                      fontVariantNumeric: 'tabular-nums',
                      marginTop: 4,
                    }}
                  >
                    {s.n}
                  </span>
                  <div>
                    <h3
                      style={{
                        fontFamily: 'var(--font-serif)',
                        fontSize: 22,
                        lineHeight: 1.25,
                        fontWeight: 500,
                        letterSpacing: '-0.012em',
                        color: 'var(--ink)',
                        marginBottom: 'var(--space-2)',
                      }}
                    >
                      {s.title}
                    </h3>
                    <p
                      style={{
                        fontSize: 15,
                        lineHeight: 1.7,
                        color: 'var(--ink-dim)',
                      }}
                    >
                      {s.body}
                    </p>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      alignItems: 'flex-start',
                      marginTop: 4,
                    }}
                  >
                    <s.Icon />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* PULL QUOTE — THE BIG INSIGHT */}
      <section
        style={{
          paddingTop: 'var(--space-6)',
          paddingBottom: 'var(--space-8)',
        }}
      >
        <div className="container-app">
          <div className="container-reading">
            <blockquote
              style={{
                borderLeft: '2px solid var(--accent)',
                paddingLeft: 'var(--space-5)',
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                fontSize: 24,
                lineHeight: 1.45,
                color: 'var(--ink)',
                letterSpacing: '-0.008em',
                margin: 0,
              }}
            >
              This isn&rsquo;t just sports betting. It&rsquo;s how every quant fund works —
              pick a specific event you believe you can price better than the consensus, gather
              the data, train the model, simulate the bets, and capture the discrepancies over
              the long run. The market changes — equities, FX, crypto perps, weather
              derivatives. The pipeline doesn&rsquo;t.
            </blockquote>
          </div>
        </div>
      </section>

      <div className="container-app">
        <div className="container-reading">
          <hr className="rule" />
        </div>
      </div>

      {/* CHAPTER LIST */}
      <section
        style={{ paddingTop: 'var(--space-7)', paddingBottom: 'var(--space-9)' }}
      >
        <div className="container-app">
          <div className="container-reading">
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <span className="eyebrow" style={{ display: 'block' }}>
                Now, the math behind each step
              </span>
              <h2
                className="display-2"
                style={{
                  marginTop: 'var(--space-3)',
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 500,
                  letterSpacing: '-0.018em',
                  fontSize: 36,
                }}
              >
                Seven short chapters.
              </h2>
            </div>
            <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {CHAPTERS.map((c, i) => (
                <li
                  key={c.slug}
                  style={{
                    borderBottom: '1px solid var(--border-soft)',
                  }}
                >
                  <Link
                    href={`/learn/${c.slug}`}
                    className="no-underline"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '48px 1fr',
                      gap: 'var(--space-5)',
                      padding: 'var(--space-5) 0',
                      alignItems: 'baseline',
                      color: 'var(--ink)',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-serif)',
                        fontStyle: 'italic',
                        fontSize: 14,
                        color: 'var(--ink-mute)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-serif)',
                          fontSize: 22,
                          lineHeight: 1.3,
                          fontWeight: 500,
                          letterSpacing: '-0.012em',
                          color: 'var(--ink)',
                        }}
                      >
                        {c.title}
                      </div>
                      <div
                        style={{
                          fontSize: 14.5,
                          color: 'var(--ink-dim)',
                          marginTop: 'var(--space-1)',
                          lineHeight: 1.6,
                        }}
                      >
                        {c.subtitle.replace(/\$([^$]+)\$/g, '$1')}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================================================
   PROCESS DIAGRAM — six numbered nodes connected by hairlines
   ============================================================ */

function ProcessDiagram() {
  // Equal spacing across the 720px reading column. We draw a flat
  // horizontal flow: connecting line behind, six circles on top.
  const positions = [60, 168, 276, 384, 492, 600];
  const cy = 28;
  return (
    <svg
      viewBox="0 0 660 84"
      width="100%"
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      {/* Connecting line */}
      <line
        x1={positions[0]}
        y1={cy}
        x2={positions[positions.length - 1]}
        y2={cy}
        stroke="var(--border-firm)"
        strokeWidth="1"
      />
      {/* Tiny arrowheads between consecutive nodes */}
      {positions.slice(0, -1).map((x, i) => {
        const mid = (x + positions[i + 1]) / 2;
        return (
          <polyline
            key={i}
            points={`${mid - 3},${cy - 3} ${mid + 1},${cy} ${mid - 3},${cy + 3}`}
            fill="none"
            stroke="var(--ink-mute)"
            strokeWidth="1"
          />
        );
      })}
      {/* Six numbered circles + label */}
      {positions.map((x, i) => (
        <g key={i}>
          <circle
            cx={x}
            cy={cy}
            r="14"
            fill="var(--bg)"
            stroke="var(--accent)"
            strokeWidth="1.25"
          />
          <text
            x={x}
            y={cy + 4}
            textAnchor="middle"
            fontFamily="var(--font-serif)"
            fontStyle="italic"
            fontSize="11"
            fill="var(--accent)"
          >
            {String(i + 1).padStart(2, '0')}
          </text>
          <text
            x={x}
            y={cy + 38}
            textAnchor="middle"
            fontFamily="var(--font-sans)"
            fontSize="9"
            letterSpacing="0.6"
            fill="var(--ink-mute)"
            style={{ textTransform: 'uppercase' }}
          >
            {STEP_LABELS[i]}
          </text>
        </g>
      ))}
    </svg>
  );
}

const STEP_LABELS = ['Event', 'Data', 'Predict', 'History', 'Decide', 'Backtest'];

/* ============================================================
   STEP-CARD ICONS — small editorial SVGs
   ============================================================ */

const STROKE = 'var(--accent)';
const stroke = { stroke: STROKE, strokeWidth: 1, fill: 'none' };

function TargetIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="18" {...stroke} />
      <circle cx="24" cy="24" r="11" {...stroke} />
      <circle cx="24" cy="24" r="4" fill={STROKE} stroke="none" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2, 3].map((col) => (
          <circle
            key={`${row}-${col}`}
            cx={10 + col * 9}
            cy={10 + row * 9}
            r="1.2"
            fill={STROKE}
          />
        )),
      )}
    </svg>
  );
}

function CurveIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      {/* Axes */}
      <line x1="8" y1="40" x2="42" y2="40" {...stroke} stroke="var(--border-firm)" />
      <line x1="8" y1="8" x2="8" y2="40" {...stroke} stroke="var(--border-firm)" />
      {/* Sigmoid-ish curve */}
      <path
        d="M 8 36 C 18 36, 22 12, 42 12"
        {...stroke}
        strokeWidth="1.4"
      />
      {/* Sample points along curve */}
      {[12, 18, 24, 30, 36].map((x, i) => (
        <circle
          key={i}
          cx={x}
          cy={36 - i * 5.5}
          r="1.4"
          fill={STROKE}
        />
      ))}
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="9" y="11" width="30" height="28" rx="1.5" {...stroke} />
      <line x1="9" y1="19" x2="39" y2="19" {...stroke} />
      <line x1="16" y1="8" x2="16" y2="14" {...stroke} />
      <line x1="32" y1="8" x2="32" y2="14" {...stroke} />
      {/* Three highlighted dates (the history) */}
      {[
        [16, 25],
        [24, 30],
        [32, 25],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="1.6" fill={STROKE} />
      ))}
    </svg>
  );
}

function DecisionIcon() {
  // Three forked outcomes from a single root
  return (
    <svg width="60" height="48" viewBox="0 0 60 48" aria-hidden="true">
      <circle cx="10" cy="24" r="2" fill={STROKE} />
      <line x1="12" y1="24" x2="32" y2="10" {...stroke} />
      <line x1="12" y1="24" x2="32" y2="24" {...stroke} />
      <line x1="12" y1="24" x2="32" y2="38" {...stroke} />
      <text
        x="36"
        y="12"
        fontFamily="var(--font-sans)"
        fontSize="7"
        letterSpacing="0.5"
        fill={STROKE}
      >
        BACK
      </text>
      <text
        x="36"
        y="26"
        fontFamily="var(--font-sans)"
        fontSize="7"
        letterSpacing="0.5"
        fill="var(--ink-mute)"
      >
        SKIP
      </text>
      <text
        x="36"
        y="40"
        fontFamily="var(--font-sans)"
        fontSize="7"
        letterSpacing="0.5"
        fill={STROKE}
      >
        LAY
      </text>
    </svg>
  );
}

function PnLIcon() {
  return (
    <svg width="56" height="48" viewBox="0 0 56 48" aria-hidden="true">
      {/* Baseline */}
      <line x1="6" y1="28" x2="50" y2="28" stroke="var(--border-firm)" strokeWidth="1" strokeDasharray="2 2" />
      {/* P&L curve — noisy, ending slightly positive */}
      <path
        d="M 6 28 L 10 30 L 14 27 L 18 31 L 22 25 L 26 32 L 30 22 L 34 28 L 38 19 L 42 24 L 46 18 L 50 22"
        {...stroke}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* End point */}
      <circle cx="50" cy="22" r="1.8" fill={STROKE} />
    </svg>
  );
}
