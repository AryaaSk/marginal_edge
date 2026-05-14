import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getStorage } from '@/lib/storage';
import {
  evaluationHashOf,
  rawContentHashes,
  simulationHashOf,
  staleStateOf,
  structuredHashOf,
} from '@/lib/storage/staleness';
import { ActivityLog } from '@/components/ActivityLog';
import { PipelineStageNav } from './PipelineStageNav';
import { DuplicateButton, DeleteButton } from './PipelineActions';

export default async function PipelineLayout({
  children,
  params,
}: LayoutProps<'/pipelines/[id]'>) {
  const { id } = await params;
  const { pipelineStore, rawStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) notFound();

  const items = await Promise.all(pipeline.config.rawDataIds.map((rid) => rawStore.get(rid)));
  const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
  const rawHashes = await rawContentHashes(rawItems);
  const structuredHash = structuredHashOf(pipeline, rawHashes);
  const evalHash = evaluationHashOf(pipeline, structuredHash);
  const simHash = simulationHashOf(pipeline, structuredHash, evalHash);

  const [structured, evalCached, simCached, status, activity] = await Promise.all([
    pipelineStore.getStructured(id),
    pipelineStore.getEvaluation(id),
    pipelineStore.getSimulation(id),
    pipelineStore.getStatus(id),
    pipelineStore.getActivity(id, 20),
  ]);

  const stages = [
    { key: 'event', href: `/pipelines/${id}/event`, label: '01 — Event', stale: undefined },
    {
      key: 'data',
      href: `/pipelines/${id}/data`,
      label: '02 — Data',
      stale: staleStateOf(structured, structuredHash),
    },
    {
      key: 'prediction',
      href: `/pipelines/${id}/prediction`,
      label: '03 — Prediction',
      stale: staleStateOf(evalCached, evalHash),
    },
    {
      key: 'decision',
      href: `/pipelines/${id}/decision`,
      label: '04 — Decision',
      stale: undefined,
    },
    {
      key: 'simulation',
      href: `/pipelines/${id}/simulation`,
      label: '05 — Simulation',
      stale: staleStateOf(simCached, simHash),
    },
  ];

  return (
    <>
      <section
        style={{
          paddingTop: 'var(--space-7)',
          paddingBottom: 'var(--space-5)',
        }}
      >
        <div className="container-app">
          <div style={{ marginBottom: 'var(--space-3)' }}>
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
              ← All pipelines
            </Link>
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 'var(--space-4)',
            }}
          >
            <h1
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: 32,
                fontWeight: 600,
                letterSpacing: '-0.02em',
                color: 'var(--ink)',
              }}
            >
              {pipeline.config.name}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                className={`pill ${
                  status.stage === 'idle'
                    ? ''
                    : status.stage === 'error'
                      ? 'pill-negative'
                      : 'pill-warning'
                }`}
              >
                {status.stage === 'error' ? `error: ${status.message ?? ''}` : status.stage}
              </span>
              <DuplicateButton pipelineId={id} />
              <DeleteButton pipelineId={id} />
            </div>
          </div>
        </div>
      </section>

      <div className="container-app">
        <PipelineStageNav stages={stages} />
      </div>

      <section style={{ paddingTop: 'var(--space-6)', paddingBottom: 'var(--space-7)' }}>
        <div className="container-app">{children}</div>
      </section>

      <div className="container-app">
        <details
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border-soft)',
            borderRadius: 'var(--radius-card)',
            padding: 'var(--space-4) var(--space-5)',
          }}
        >
          <summary
            style={{
              cursor: 'pointer',
              fontSize: 12,
              color: 'var(--ink-mute)',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              fontWeight: 500,
            }}
          >
            Activity log · {activity.length}
          </summary>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <ActivityLog entries={activity} />
          </div>
        </details>
      </div>
    </>
  );
}
