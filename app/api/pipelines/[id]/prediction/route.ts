import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';
import { trainAndEvaluate } from '@/lib/execution/runPipeline';
import {
  evaluationHashOf,
  rawContentHashes,
  structuredHashOf,
} from '@/lib/storage/staleness';

/**
 * POST /api/pipelines/[id]/prediction
 *
 * Re-trains the user's prediction model on the training partition and
 * re-evaluates it on the validation partition. Computes the market-implied
 * baseline in parallel.
 *
 * Requires that the structured artifact exists (run conversion first).
 */
export async function POST(_req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]/prediction'>) {
  const { id } = await ctx.params;
  const { pipelineStore, rawStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) return Response.json({ error: 'pipeline not found' }, { status: 404 });

  const structured = await pipelineStore.getStructured(id);
  if (!structured) {
    return Response.json(
      { error: 'no structured data; run conversion first' },
      { status: 400 },
    );
  }

  try {
    await pipelineStore.setStatus(id, {
      stage: 'training',
      startedAt: new Date().toISOString(),
    });

    const result = trainAndEvaluate({
      config: pipeline.config,
      structured: structured.body,
      bootstrapSeed: 42,
    });

    const items = await Promise.all(pipeline.config.rawDataIds.map((rid) => rawStore.get(rid)));
    const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
    const rawHashes = await rawContentHashes(rawItems);
    const structuredHash = structuredHashOf(pipeline, rawHashes);
    const inputHash = evaluationHashOf(pipeline, structuredHash);

    await pipelineStore.setEvaluation(id, {
      inputHash,
      computedAt: new Date().toISOString(),
      body: result,
    });
    await pipelineStore.appendActivity(id, {
      at: new Date().toISOString(),
      kind: 'prediction',
      message: `Trained + evaluated. log loss=${result.logLoss.mean.toFixed(3)} (CI [${result.logLoss.ciLow.toFixed(3)}, ${result.logLoss.ciHigh.toFixed(3)}]).`,
    });
    await pipelineStore.setStatus(id, { stage: 'idle' });

    return Response.json({ evaluation: result, inputHash });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await pipelineStore.setStatus(id, { stage: 'error', message: msg });
    await pipelineStore.appendActivity(id, {
      at: new Date().toISOString(),
      kind: 'prediction',
      message: `Prediction failed: ${msg.slice(0, 200)}`,
    });
    return Response.json({ error: msg }, { status: 500 });
  }
}
