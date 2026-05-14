import { notFound } from 'next/navigation';
import { getStorage } from '@/lib/storage';
import { defaultDecisionCode } from '@/lib/codeTemplates';
import { EduBlock } from '@/components/EduBlock';
import { DecisionPageClient } from './DecisionPageClient';

export default async function DecisionPage({ params }: PageProps<'/pipelines/[id]/decision'>) {
  const { id } = await params;
  const { pipelineStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) notFound();
  return (
    <div>
      <EduBlock
        eyebrow="What this stage is for"
        title="Turn a probability into a bet"
        learn={{ href: '/learn/edge-equation', label: 'The edge equation' }}
      >
        <p>
          Backing is +EV when your <code>p &gt; 1/O</code>; laying when <code>p &lt; 1/O</code>.
          Stake sizing, threshold and bankroll all live as code below — the framework only
          requires you return BACK / LAY / SKIP with a numeric stake.
        </p>
      </EduBlock>
      <DecisionPageClient
        pipelineId={id}
        code={pipeline.config.decisionCode}
        defaultCode={defaultDecisionCode()}
        defaultRecord={`{"closingOddsTeamAWin":2.0,"teamAIsHome":true,"teamA":"Liverpool","teamB":"Brighton","date":"2024-09-01"}`}
      />
    </div>
  );
}
