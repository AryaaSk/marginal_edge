import { notFound } from 'next/navigation';
import { getStorage } from '@/lib/storage';
import { EduBlock } from '@/components/EduBlock';
import { EventEditor } from './EventEditor';

export default async function EventPage({ params }: PageProps<'/pipelines/[id]/event'>) {
  const { id } = await params;
  const { pipelineStore, rawStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) notFound();
  const allRaw = await rawStore.list();
  return (
    <div>
      <EventEditor
        pipelineId={id}
        config={pipeline.config}
        allRawData={allRaw.map((r) => ({
          id: r.id,
          source: r.source,
          tags: r.tags,
          description: r.description,
        }))}
      />

      <EduBlock
        eyebrow="Methodology"
        title="Why the split date matters"
        learn={{ href: '/learn/methodology', label: 'Train / validation / test, in full' }}
      >
        <p>
          Records <em>before</em> the split train and validate the model; records <em>on or after</em>
          are the simulation. This is the discipline that stops you tuning on your test set.
        </p>
      </EduBlock>
    </div>
  );
}
