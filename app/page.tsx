import Link from 'next/link';
import { getStorage } from '@/lib/storage';
import {
  evaluationHashOf,
  rawContentHashes,
  simulationHashOf,
  staleStateOf,
  structuredHashOf,
} from '@/lib/storage/staleness';
import { PipelineGrid, type PipelineCardData } from './PipelineGrid';

export default async function DashboardPage() {
  const { pipelineStore, rawStore } = await getStorage();
  const pipelines = await pipelineStore.list();

  const cards: PipelineCardData[] = await Promise.all(
    pipelines.map(async (p) => {
      const items = await Promise.all(p.config.rawDataIds.map((id) => rawStore.get(id)));
      const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
      const rawHashes = await rawContentHashes(rawItems);
      const structuredHash = structuredHashOf(p, rawHashes);
      const evalHash = evaluationHashOf(p, structuredHash);
      const simHash = simulationHashOf(p, structuredHash, evalHash);
      const [structured, evalCached, simCached, status] = await Promise.all([
        pipelineStore.getStructured(p.id),
        pipelineStore.getEvaluation(p.id),
        pipelineStore.getSimulation(p.id),
        pipelineStore.getStatus(p.id),
      ]);
      return {
        id: p.id,
        name: p.config.name,
        status,
        staleness: {
          structured: staleStateOf(structured, structuredHash),
          evaluation: staleStateOf(evalCached, evalHash),
          simulation: staleStateOf(simCached, simHash),
        },
        sim: simCached?.body
          ? {
              totalPnL: simCached.body.totalPnL,
              numBets: simCached.body.numBets,
              hitRate: simCached.body.hitRate.mean,
              clv: simCached.body.clv.mean,
            }
          : null,
      };
    }),
  );

  return (
    <>
      <section
        style={{
          paddingTop: 'var(--space-9)',
          paddingBottom: 'var(--space-7)',
        }}
      >
        <div className="container-app">
          <span className="eyebrow fade-up" style={{ display: 'block' }}>
            A market prediction testbed
          </span>
          <h1 className="display-1 fade-up-1" style={{ marginTop: 'var(--space-4)' }}>
            Can your model beat the&nbsp;market?
          </h1>
          <p
            className="tagline fade-up-2"
            style={{ marginTop: 'var(--space-5)', maxWidth: 640 }}
          >
            Build a pipeline, train a predictor, simulate the bets — and see whether you would
            have made money.
          </p>
        </div>
      </section>

      <div className="container-app">
        <hr className="rule rule-firm" />
      </div>

      <section
        style={{
          paddingTop: 'var(--space-6)',
          paddingBottom: 'var(--space-9)',
        }}
      >
        <div className="container-app">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 'var(--space-5)',
            }}
          >
            <h2 className="text-h2">Pipelines</h2>
            <Link href="/pipelines/new" className="btn btn-primary">
              + New pipeline
            </Link>
          </div>

          {cards.length === 0 ? (
            <div
              style={{
                padding: 'var(--space-8) var(--space-6)',
                textAlign: 'center',
                background: 'var(--surface)',
                border: '1px solid var(--border-soft)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <p style={{ color: 'var(--ink-dim)', marginBottom: 'var(--space-4)' }}>
                No pipelines yet.{' '}
                <Link href="/learn">Read the math first</Link> or jump in.
              </p>
              <Link href="/pipelines/new" className="btn btn-primary">
                Create your first pipeline
              </Link>
            </div>
          ) : (
            <PipelineGrid cards={cards} />
          )}
        </div>
      </section>
    </>
  );
}
