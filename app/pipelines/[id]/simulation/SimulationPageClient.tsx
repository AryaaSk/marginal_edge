'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MetricRow } from '@/components/MetricRow';
import { PnLChart } from '@/components/PnLChart';
import { StalenessBadge } from '@/components/StalenessBadge';
import type { SimulationResult } from '@/lib/domain/types';
import type { StaleState } from '@/lib/storage/staleness';

export function SimulationPageClient({
  pipelineId,
  haveStructured,
  simulation,
  stale,
}: {
  pipelineId: string;
  haveStructured: boolean;
  simulation: SimulationResult | null;
  stale: StaleState;
}) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'batch' | 'sequential'>('batch');
  const [revealed, setRevealed] = useState(0);

  async function run() {
    setError(null);
    setRunning(true);
    const r = await fetch(`/api/pipelines/${pipelineId}/simulation`, { method: 'POST' });
    setRunning(false);
    if (!r.ok) {
      setError((await r.json().catch(() => ({}))).error ?? 'run failed');
      return;
    }
    setRevealed(0);
    router.refresh();
  }

  const revealedBets = useMemo(
    () => (simulation ? simulation.bets.slice(0, revealed) : []),
    [simulation, revealed],
  );
  const revealedCurve = useMemo(() => {
    if (!simulation) return [];
    return simulation.pnlCurve.slice(0, revealed);
  }, [simulation, revealed]);

  return (
    <div style={{ marginTop: 'var(--space-5)' }}>
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 'var(--space-4)',
          padding: 'var(--space-4) var(--space-5)',
          marginBottom: 'var(--space-5)',
        }}
      >
        <StalenessBadge state={stale} />
        <div
          style={{
            display: 'inline-flex',
            border: '1px solid var(--border-firm)',
            borderRadius: 'var(--radius-input)',
            overflow: 'hidden',
          }}
        >
          <button
            onClick={() => setMode('batch')}
            style={{
              padding: '6px 12px',
              fontSize: 13,
              border: 'none',
              background: mode === 'batch' ? 'var(--ink)' : 'var(--surface)',
              color: mode === 'batch' ? 'var(--surface)' : 'var(--ink-dim)',
              cursor: 'pointer',
            }}
          >
            Batch
          </button>
          <button
            onClick={() => setMode('sequential')}
            style={{
              padding: '6px 12px',
              fontSize: 13,
              border: 'none',
              borderLeft: '1px solid var(--border-firm)',
              background: mode === 'sequential' ? 'var(--ink)' : 'var(--surface)',
              color: mode === 'sequential' ? 'var(--surface)' : 'var(--ink-dim)',
              cursor: 'pointer',
            }}
          >
            Sequential reveal
          </button>
        </div>
        <button
          className="btn btn-primary"
          style={{ marginLeft: 'auto' }}
          onClick={run}
          disabled={running || !haveStructured}
        >
          {running ? 'Running…' : 'Run simulation'}
        </button>
      </div>

      {error && (
        <div
          className="card"
          style={{
            borderColor: 'rgba(163, 60, 44, 0.4)',
            color: 'var(--negative)',
            fontSize: 13,
            marginBottom: 'var(--space-5)',
          }}
        >
          {error}
        </div>
      )}

      {simulation ? (
        <>
          <div className="card" style={{ marginBottom: 'var(--space-5)' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 'var(--space-4)',
                flexWrap: 'wrap',
                marginBottom: 'var(--space-5)',
              }}
            >
              <h3 className="text-h3">Results</h3>
              <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>
                {simulation.numBets} bets · {simulation.numSkipped} skipped ·{' '}
                {simulation.bets.length} records considered
              </div>
            </div>
            <div className="metric-strip">
              <MetricRow
                label="Total P&L"
                value={simulation.totalPnL}
                decimals={2}
                signed
                hint="after commission"
              />
              <MetricRow
                label="Hit rate"
                value={{
                  mean: simulation.hitRate.mean * 100,
                  ciLow: simulation.hitRate.ciLow * 100,
                  ciHigh: simulation.hitRate.ciHigh * 100,
                }}
                decimals={1}
                hint="% of taken bets that won"
              />
              <MetricRow
                label="CLV"
                value={simulation.clv}
                decimals={4}
                signed
                hint="positive = consistently picking the favourable side"
              />
            </div>
            <div style={{ marginTop: 'var(--space-6)' }}>
              <h4
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'var(--ink)',
                  marginBottom: 'var(--space-3)',
                }}
              >
                Cumulative P&amp;L
              </h4>
              <PnLChart
                data={mode === 'sequential' ? revealedCurve : simulation.pnlCurve}
                height={260}
              />
            </div>
          </div>

          {mode === 'sequential' && (
            <div className="card" style={{ marginBottom: 'var(--space-5)' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                  marginBottom: 'var(--space-4)',
                }}
              >
                <button
                  className="btn btn-primary"
                  onClick={() =>
                    setRevealed((r) => Math.min(r + 1, simulation.bets.length))
                  }
                  disabled={revealed >= simulation.bets.length}
                >
                  Reveal next
                </button>
                <button
                  className="btn"
                  onClick={() =>
                    setRevealed((r) => Math.min(r + 10, simulation.bets.length))
                  }
                  disabled={revealed >= simulation.bets.length}
                >
                  Skip 10
                </button>
                <button
                  className="btn"
                  onClick={() => setRevealed(simulation.bets.length)}
                  disabled={revealed >= simulation.bets.length}
                >
                  Reveal all
                </button>
                <button
                  className="btn"
                  onClick={() => setRevealed(0)}
                  disabled={revealed === 0}
                >
                  Reset
                </button>
                <div
                  style={{
                    marginLeft: 'auto',
                    fontSize: 13,
                    color: 'var(--ink-mute)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {revealed} / {simulation.bets.length}
                </div>
              </div>
              <div style={{ maxHeight: 480, overflowY: 'auto' }}>
                {revealedBets
                  .slice()
                  .reverse()
                  .map((b) => (
                    <BetCard key={b.recordIndex} bet={b} />
                  ))}
              </div>
            </div>
          )}

          {mode === 'batch' && (
            <div className="card" style={{ marginBottom: 'var(--space-5)' }}>
              <h4
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'var(--ink)',
                  marginBottom: 'var(--space-4)',
                }}
              >
                All bets
              </h4>
              <div style={{ maxHeight: 480, overflowY: 'auto' }}>
                <table className="editorial">
                  <thead>
                    <tr>
                      <th>Summary</th>
                      <th className="num">p model</th>
                      <th className="num">p market</th>
                      <th>Action</th>
                      <th className="num">Stake</th>
                      <th className="num">Outcome</th>
                      <th className="num">P&L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simulation.bets.map((b) => (
                      <tr key={b.recordIndex}>
                        <td style={{ fontSize: 13, color: 'var(--ink-dim)' }}>
                          {b.recordSummary}
                        </td>
                        <td className="num" style={{ fontSize: 13 }}>
                          {b.predictedP.toFixed(3)}
                        </td>
                        <td className="num" style={{ fontSize: 13 }}>
                          {b.marketP.toFixed(3)}
                        </td>
                        <td>
                          <span
                            className={`pill ${
                              b.decision === 'BACK'
                                ? 'pill-positive'
                                : b.decision === 'LAY'
                                  ? 'pill-accent'
                                  : ''
                            }`}
                          >
                            {b.decision}
                          </span>
                        </td>
                        <td className="num" style={{ fontSize: 13 }}>
                          {b.stake.toFixed(2)}
                        </td>
                        <td className="num" style={{ fontSize: 13 }}>
                          {b.outcome}
                        </td>
                        <td
                          className="num"
                          style={{
                            fontSize: 13,
                            color:
                              b.pnl > 0
                                ? 'var(--positive)'
                                : b.pnl < 0
                                  ? 'var(--negative)'
                                  : 'var(--ink-mute)',
                            fontWeight: 500,
                          }}
                        >
                          {b.pnl > 0 ? '+' : ''}
                          {b.pnl.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {simulation.failedRecords.length > 0 && (
            <details
              className="card"
              style={{ marginBottom: 'var(--space-5)' }}
            >
              <summary
                style={{
                  fontSize: 13,
                  color: 'var(--warning)',
                  cursor: 'pointer',
                }}
              >
                {simulation.failedRecords.length} record(s) failed simulation
              </summary>
              <pre style={{ marginTop: 'var(--space-3)', maxHeight: 280 }}>
                {JSON.stringify(simulation.failedRecords.slice(0, 50), null, 2)}
              </pre>
            </details>
          )}
        </>
      ) : (
        <div className="card" style={{ fontSize: 13, color: 'var(--ink-dim)' }}>
          {haveStructured
            ? 'No simulation yet. Click “Run simulation”.'
            : 'No structured data yet. Go back to the Data stage and run the conversion.'}
        </div>
      )}
    </div>
  );
}

function BetCard({ bet }: { bet: SimulationResult['bets'][number] }) {
  const tone = bet.pnl > 0 ? 'positive' : bet.pnl < 0 ? 'negative' : 'neutral';
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto auto auto',
        gap: 'var(--space-4)',
        alignItems: 'baseline',
        padding: 'var(--space-3) var(--space-4)',
        borderBottom: '1px solid var(--border-soft)',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div
        style={{
          fontSize: 13.5,
          color: 'var(--ink)',
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {bet.recordSummary}
      </div>
      <div
        style={{
          fontSize: 12,
          color: 'var(--ink-mute)',
          whiteSpace: 'nowrap',
        }}
      >
        p {bet.predictedP.toFixed(3)} · m {bet.marketP.toFixed(3)}
      </div>
      <span
        className={`pill ${
          bet.decision === 'BACK'
            ? 'pill-positive'
            : bet.decision === 'LAY'
              ? 'pill-accent'
              : ''
        }`}
      >
        {bet.decision} · {bet.stake.toFixed(2)}
      </span>
      <div
        style={{
          fontSize: 14,
          textAlign: 'right',
          minWidth: 80,
          color:
            tone === 'positive'
              ? 'var(--positive)'
              : tone === 'negative'
                ? 'var(--negative)'
                : 'var(--ink-mute)',
          fontWeight: 500,
        }}
      >
        {bet.pnl > 0 ? '+' : ''}
        {bet.pnl.toFixed(2)}
        <span
          style={{
            display: 'block',
            fontSize: 11,
            color: 'var(--ink-mute)',
            fontWeight: 400,
            marginTop: 2,
          }}
        >
          outcome {bet.outcome}
        </span>
      </div>
    </div>
  );
}
