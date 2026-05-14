import { notFound } from 'next/navigation';
import { getStorage } from '@/lib/storage';
import {
  evaluationHashOf,
  rawContentHashes,
  simulationHashOf,
  staleStateOf,
  structuredHashOf,
} from '@/lib/storage/staleness';
import { EduBlock } from '@/components/EduBlock';
import { SimulationPageClient } from './SimulationPageClient';

export default async function SimulationPage({ params }: PageProps<'/pipelines/[id]/simulation'>) {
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
  const structured = await pipelineStore.getStructured(id);
  const sim = await pipelineStore.getSimulation(id);
  return (
    <div>
      <EduBlock
        eyebrow="What this stage is for"
        title="Settle the bets and tally the result"
        learn={{ href: '/learn/clv-vs-pnl', label: 'CLV vs P&L' }}
      >
        <p>
          Runs prediction → decision over the betting partition and computes P&amp;L with
          commission, hit rate, and CLV. Read CLV first; it&apos;s signal. P&amp;L is signal
          plus variance.
        </p>
      </EduBlock>
      <SimulationPageClient
        pipelineId={id}
        haveStructured={!!structured}
        simulation={sim?.body ?? null}
        stale={staleStateOf(sim, simHash)}
      />
    </div>
  );
}
