'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StalenessBadge } from '@/components/StalenessBadge';
import type { StaleState } from '@/lib/storage/staleness';
import type { PipelineStatus, PointWithCI } from '@/lib/domain/types';

export interface PipelineCardData {
  id: string;
  name: string;
  status: PipelineStatus;
  staleness: { structured: StaleState; evaluation: StaleState; simulation: StaleState };
  sim: {
    totalPnL: PointWithCI;
    numBets: number;
    hitRate: number;
    clv: number;
  } | null;
}

function fmt(n: number, dec = 2, signed = false): string {
  if (!Number.isFinite(n)) return '—';
  const s = n.toFixed(dec);
  return signed && n > 0 ? `+${s}` : s;
}

function valueTone(n: number): string | undefined {
  if (!Number.isFinite(n)) return undefined;
  if (n > 0) return 'var(--positive)';
  if (n < 0) return 'var(--negative)';
  return undefined;
}

/**
 * Pipelines as an editorial table — every row tells the whole story at a
 * glance: name, P&L, hit rate, CLV, # bets, staleness. Multi-select rows
 * for the Compare view.
 */
export function PipelineGrid({ cards }: { cards: PipelineCardData[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div>
      <table className="editorial">
        <colgroup>
          <col style={{ width: 36 }} />
          <col />
          <col style={{ width: 140 }} />
          <col style={{ width: 120 }} />
          <col style={{ width: 130 }} />
          <col style={{ width: 80 }} />
          <col style={{ width: 80 }} />
        </colgroup>
        <thead>
          <tr>
            <th />
            <th>Pipeline</th>
            <th className="num">Total P&amp;L</th>
            <th className="num">Hit rate</th>
            <th className="num">CLV</th>
            <th className="num">Bets</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {cards.map((c) => {
            const isSelected = selected.has(c.id);
            const pnl = c.sim?.totalPnL.mean ?? NaN;
            const pnlCi = c.sim?.totalPnL;
            return (
              <tr key={c.id} className={isSelected ? '' : 'is-clickable'}>
                <td>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggle(c.id)}
                    aria-label={`Select ${c.name}`}
                  />
                </td>
                <td>
                  <Link
                    href={`/pipelines/${c.id}/event`}
                    className="no-underline"
                    style={{
                      color: 'var(--ink)',
                      fontWeight: 500,
                      fontSize: 14.5,
                      letterSpacing: '-0.005em',
                    }}
                  >
                    {c.name}
                  </Link>
                  <div
                    style={{
                      display: 'flex',
                      gap: 6,
                      marginTop: 6,
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <StalenessBadge state={c.staleness.simulation} />
                    {c.status.stage !== 'idle' && (
                      <span
                        className={`pill ${
                          c.status.stage === 'error' ? 'pill-negative' : 'pill-warning'
                        }`}
                      >
                        {c.status.stage}
                      </span>
                    )}
                  </div>
                </td>
                <td className="num">
                  {c.sim ? (
                    <>
                      <div style={{ color: valueTone(pnl), fontWeight: 500 }}>
                        {fmt(pnl, 2, true)}
                      </div>
                      {pnlCi && (
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--ink-mute)',
                            marginTop: 2,
                          }}
                        >
                          [{fmt(pnlCi.ciLow, 1)}, {fmt(pnlCi.ciHigh, 1)}]
                        </div>
                      )}
                    </>
                  ) : (
                    <span style={{ color: 'var(--ink-mute)' }}>—</span>
                  )}
                </td>
                <td className="num">
                  {c.sim?.numBets ? (
                    `${fmt(c.sim.hitRate * 100, 1)}%`
                  ) : (
                    <span style={{ color: 'var(--ink-mute)' }}>—</span>
                  )}
                </td>
                <td className="num">
                  {c.sim?.numBets ? (
                    fmt(c.sim.clv, 4, true)
                  ) : (
                    <span style={{ color: 'var(--ink-mute)' }}>—</span>
                  )}
                </td>
                <td className="num" style={{ color: 'var(--ink-dim)' }}>
                  {c.sim?.numBets ?? (
                    <span style={{ color: 'var(--ink-mute)' }}>—</span>
                  )}
                </td>
                <td className="num">
                  <Link
                    href={`/pipelines/${c.id}/event`}
                    className="no-underline"
                    style={{ fontSize: 13, color: 'var(--accent)' }}
                  >
                    open →
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {selected.size > 0 && (
        <div
          style={{
            position: 'sticky',
            bottom: 16,
            marginTop: 16,
            background: 'var(--surface)',
            border: '1px solid var(--border-firm)',
            borderRadius: 'var(--radius-card)',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: 13,
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <span style={{ color: 'var(--ink-dim)' }}>{selected.size} selected</span>
          <button className="btn" onClick={() => setSelected(new Set())}>
            Clear
          </button>
          <button
            className="btn btn-primary"
            style={{ marginLeft: 'auto' }}
            onClick={() => router.push(`/compare?ids=${Array.from(selected).join(',')}`)}
          >
            Compare →
          </button>
        </div>
      )}
    </div>
  );
}
