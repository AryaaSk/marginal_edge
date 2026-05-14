import { notFound } from 'next/navigation';
import { getStorage } from '@/lib/storage';
import {
  evaluationHashOf,
  rawContentHashes,
  staleStateOf,
  structuredHashOf,
} from '@/lib/storage/staleness';
import { defaultPredictionCode } from '@/lib/codeTemplates';
import { EduBlock } from '@/components/EduBlock';
import { PredictionPageClient } from './PredictionPageClient';

export default async function PredictionPage({ params }: PageProps<'/pipelines/[id]/prediction'>) {
  const { id } = await params;
  const { pipelineStore, rawStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) notFound();
  const items = await Promise.all(pipeline.config.rawDataIds.map((rid) => rawStore.get(rid)));
  const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
  const rawHashes = await rawContentHashes(rawItems);
  const structuredHash = structuredHashOf(pipeline, rawHashes);
  const evalHash = evaluationHashOf(pipeline, structuredHash);
  const structured = await pipelineStore.getStructured(id);
  const evalCached = await pipelineStore.getEvaluation(id);
  return (
    <div>
      <EduBlock
        eyebrow="What this stage is for"
        title="Train the model. Measure it honestly."
        learn={{ href: '/learn/calibration-vs-accuracy', label: 'Why calibration beats accuracy' }}
      >
        <p>
          Training runs on the first 80% of pre-split records; metrics are computed on the last
          20% (validation). The betting partition is reserved for the simulation, never touched
          here.
        </p>
      </EduBlock>
      <PredictionPageClient
        pipelineId={id}
        code={pipeline.config.predictionCode}
        defaultCode={defaultPredictionCode()}
        haveStructured={!!structured}
        evaluation={evalCached?.body ?? null}
        stale={staleStateOf(evalCached, evalHash)}
      />
    </div>
  );
}
