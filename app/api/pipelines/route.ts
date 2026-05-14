import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';
import {
  defaultConversionPrompt,
  defaultDecisionCode,
  defaultDecisionConfig,
  defaultOddsExtractor,
  defaultOutcomeExtractor,
  defaultPredictionCode,
  defaultRecordSummary,
} from '@/lib/codeTemplates';
import type { PipelineConfig } from '@/lib/domain/types';
import {
  evaluationHashOf,
  rawContentHashes,
  simulationHashOf,
  staleStateOf,
  structuredHashOf,
} from '@/lib/storage/staleness';

export async function GET() {
  const { pipelineStore, rawStore } = await getStorage();
  const pipelines = await pipelineStore.list();

  // For each pipeline, compute staleness for downstream cached artifacts.
  // This is what the dashboard needs to render the cards.
  const augmented = await Promise.all(
    pipelines.map(async (p) => {
      const items = await Promise.all(p.config.rawDataIds.map((id) => rawStore.get(id)));
      const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
      const rawHashes = await rawContentHashes(rawItems);
      const structuredHash = structuredHashOf(p, rawHashes);
      const structured = await pipelineStore.getStructured(p.id);
      const evalCached = await pipelineStore.getEvaluation(p.id);
      const simCached = await pipelineStore.getSimulation(p.id);
      const evalHash = evaluationHashOf(p, structuredHash);
      const simHash = simulationHashOf(p, structuredHash, evalHash);
      const status = await pipelineStore.getStatus(p.id);
      return {
        pipeline: p,
        status,
        staleness: {
          structured: staleStateOf(structured, structuredHash),
          evaluation: staleStateOf(evalCached, evalHash),
          simulation: staleStateOf(simCached, simHash),
        },
        cachedSimulation: simCached?.body
          ? {
              totalPnL: simCached.body.totalPnL.mean,
              numBets: simCached.body.numBets,
              hitRate: simCached.body.hitRate.mean,
              clv: simCached.body.clv.mean,
            }
          : null,
      };
    }),
  );

  return Response.json({ pipelines: augmented });
}

export async function POST(req: NextRequest) {
  const { pipelineStore } = await getStorage();
  const body = (await req.json()) as Partial<PipelineConfig> & { name: string };
  const config: PipelineConfig = {
    name: body.name,
    rawDataIds: body.rawDataIds ?? [],
    splitField: body.splitField ?? 'date',
    splitValue: body.splitValue ?? '2022-08-01',
    conversionPrompt: body.conversionPrompt ?? defaultConversionPrompt(),
    outcomeExtractor: body.outcomeExtractor ?? defaultOutcomeExtractor(),
    oddsExtractor: body.oddsExtractor ?? defaultOddsExtractor(),
    recordSummaryExtractor: body.recordSummaryExtractor ?? defaultRecordSummary(),
    predictionCode: body.predictionCode ?? defaultPredictionCode(),
    decisionCode: body.decisionCode ?? defaultDecisionCode(),
    decisionConfig: body.decisionConfig ?? defaultDecisionConfig(),
  };
  const p = await pipelineStore.create(config);
  return Response.json({ pipeline: p }, { status: 201 });
}
