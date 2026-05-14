import Link from 'next/link';
import { getStorage } from '@/lib/storage';
import type { SimulationResult, PointWithCI } from '@/lib/domain/types';
import { CompareChart } from './CompareChart';

interface Loaded {
  id: string;
  name: string;
  simulation: SimulationResult | null;
}

function fmt(n: number, dec = 2, signed = false): string {
  if (!Number.isFinite(n)) return '—';
  const s = n.toFixed(dec);
  return signed && n > 0 ? `+${s}` : s;
}

function withCI(p: PointWithCI, dec: number): string {
  return `${fmt(p.mean, dec, true)} [${fmt(p.ciLow, dec)}, ${fmt(p.ciHigh, dec)}]`;
}

export default async function ComparePage({ searchParams }: PageProps<'/compare'>) {
  const sp = await searchParams;
  const idsRaw = sp.ids;
  const ids = typeof idsRaw === 'string' ? idsRaw.split(',').filter(Boolean) : [];
  const { pipelineStore } = await getStorage();

  const loaded: Loaded[] = await Promise.all(
    ids.map(async (id) => {
      const p = await pipelineStore.get(id);
      const sim = await pipelineStore.getSimulation(id);
      return {
        id,
        name: p?.config.name ?? `(missing: ${id})`,
        simulation: sim?.body ?? null,
      };
    }),
  );

  const datesSet = new Set<string>();
  for (const l of loaded) {
    if (!l.simulation) continue;
    for (const p of l.simulation.pnlCurve) datesSet.add(p.at);
  }
  const dates = Array.from(datesSet).sort();

  return (
    <>
      <section style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-5)' }}>
        <div className="container-app">
          <Link
            href="/"
            style={{
              fontSize: 12,
              color: 'var(--ink-mute)',
              textDecoration: 'none',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            ← Back to pipelines
          </Link>
          <h1
            className="display-2"
            style={{ marginTop: 'var(--space-3)' }}
          >
            Compare
          </h1>
        </div>
      </section>

      <div className="container-app">
        <hr className="rule rule-firm" />
      </div>

      <section style={{ paddingTop: 'var(--space-5)', paddingBottom: 'var(--space-9)' }}>
        <div className="container-app">
          {loaded.length === 0 ? (
            <div
              style={{
                padding: 'var(--space-6)',
                fontSize: 13,
                color: 'var(--ink-dim)',
                background: 'var(--surface)',
                border: '1px solid var(--border-soft)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              No pipelines selected. Add <code>?ids=pipelineA,pipelineB</code> to the URL or
              use the multi-select on the dashboard.
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 'var(--space-6)' }}>
                <table className="editorial">
                  <thead>
                    <tr>
                      <th>Pipeline</th>
                      <th className="num">Bets</th>
                      <th className="num">Total P&amp;L</th>
                      <th className="num">Hit rate</th>
                      <th className="num">CLV</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loaded.map((l) => (
                      <tr key={l.id}>
                        <td>
                          <Link
                            href={`/pipelines/${l.id}/event`}
                            className="no-underline"
                            style={{
                              color: 'var(--ink)',
                              fontWeight: 500,
                              fontSize: 14,
                            }}
                          >
                            {l.name}
                          </Link>
                        </td>
                        <td className="num" style={{ color: 'var(--ink-dim)' }}>
                          {l.simulation?.numBets ?? '—'}
                        </td>
                        <td
                          className="num"
                          style={{
                            color: l.simulation
                              ? l.simulation.totalPnL.mean > 0
                                ? 'var(--positive)'
                                : l.simulation.totalPnL.mean < 0
                                  ? 'var(--negative)'
                                  : 'var(--ink-dim)'
                              : 'var(--ink-mute)',
                            fontWeight: 500,
                          }}
                        >
                          {l.simulation ? withCI(l.simulation.totalPnL, 2) : '—'}
                        </td>
                        <td className="num" style={{ color: 'var(--ink-dim)' }}>
                          {l.simulation
                            ? withCI(
                                {
                                  mean: l.simulation.hitRate.mean * 100,
                                  ciLow: l.simulation.hitRate.ciLow * 100,
                                  ciHigh: l.simulation.hitRate.ciHigh * 100,
                                },
                                1,
                              ) + '%'
                            : '—'}
                        </td>
                        <td className="num" style={{ color: 'var(--ink-dim)' }}>
                          {l.simulation ? withCI(l.simulation.clv, 4) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card">
                <h3 className="text-h3" style={{ marginBottom: 'var(--space-4)' }}>
                  Cumulative P&amp;L
                </h3>
                <CompareChart loaded={loaded} dates={dates} />
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 'var(--space-4)',
                    fontSize: 12,
                    marginTop: 'var(--space-3)',
                    color: 'var(--ink-dim)',
                  }}
                >
                  {loaded.map((l, i) => (
                    <span
                      key={l.id}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <span
                        style={{
                          display: 'inline-block',
                          width: 12,
                          height: 2,
                          background: COLORS[i % COLORS.length],
                        }}
                      />
                      {l.name}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

const COLORS = ['#1E3A5F', '#1F6E3A', '#A33C2C', '#9A6B12', '#5E5A52'];
