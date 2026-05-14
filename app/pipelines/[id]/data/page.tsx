import { notFound } from 'next/navigation';
import { getStorage } from '@/lib/storage';
import {
  evaluationHashOf,
  rawContentHashes,
  staleStateOf,
  structuredHashOf,
} from '@/lib/storage/staleness';
import {
  defaultConversionPrompt,
  defaultOddsExtractor,
  defaultOutcomeExtractor,
  defaultRecordSummary,
} from '@/lib/codeTemplates';
import { EduBlock } from '@/components/EduBlock';
import { DataPageClient } from './DataPageClient';

export default async function DataPage({ params }: PageProps<'/pipelines/[id]/data'>) {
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
  const stale = staleStateOf(structured, structuredHash);

  return (
    <div>
      <EduBlock
        eyebrow="What this stage is for"
        title="Describe the data, don’t parse it"
        learn={{ href: '/learn/pipeline-flow', label: 'How a pipeline works' }}
      >
        <p>
          The conversion prompt is intent in English — Claude reads the raw files and emits
          structured records. Two tiny extractors then tell the framework how to read a binary
          outcome and the relevant odds from your record shape.
        </p>
      </EduBlock>

      <DataPageClient
        pipelineId={id}
        defaults={{
          conversionPrompt: defaultConversionPrompt(),
          outcomeExtractor: defaultOutcomeExtractor(),
          oddsExtractor: defaultOddsExtractor(),
          recordSummaryExtractor: defaultRecordSummary(),
        }}
        config={pipeline.config}
        rawCount={rawItems.length}
        structured={
          structured
            ? {
                count: structured.body.length,
                computedAt: structured.computedAt,
                sample: structured.body.slice(0, 8),
                inputHash: structured.inputHash,
              }
            : null
        }
        currentHash={structuredHash}
        evalHash={evalHash}
        stale={stale}
      />
    </div>
  );
}
