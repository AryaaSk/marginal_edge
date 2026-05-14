import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';
import { simulatePipeline } from '@/lib/execution/runPipeline';
import {
  evaluationHashOf,
  rawContentHashes,
  simulationHashOf,
  structuredHashOf,
} from '@/lib/storage/staleness';

export async function POST(_req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]/simulation'>) {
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
      stage: 'simulating',
      startedAt: new Date().toISOString(),
    });

    const result = simulatePipeline({
      config: pipeline.config,
      structured: structured.body,
      bootstrapSeed: 42,
    });

    const items = await Promise.all(pipeline.config.rawDataIds.map((rid) => rawStore.get(rid)));
    const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
    const rawHashes = await rawContentHashes(rawItems);
    const structuredHash = structuredHashOf(pipeline, rawHashes);
    const evalHash = evaluationHashOf(pipeline, structuredHash);
    const inputHash = simulationHashOf(pipeline, structuredHash, evalHash);

    await pipelineStore.setSimulation(id, {
      inputHash,
      computedAt: new Date().toISOString(),
      body: result,
    });
    await pipelineStore.appendActivity(id, {
      at: new Date().toISOString(),
      kind: 'simulation',
      message: `Simulation: ${result.numBets} bets, ${result.numSkipped} skips, P&L=${result.totalPnL.mean.toFixed(2)}, CLV=${result.clv.mean.toFixed(4)}.`,
    });
    await pipelineStore.setStatus(id, { stage: 'idle' });
    return Response.json({ simulation: result, inputHash });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await pipelineStore.setStatus(id, { stage: 'error', message: msg });
    await pipelineStore.appendActivity(id, {
      at: new Date().toISOString(),
      kind: 'simulation',
      message: `Simulation failed: ${msg.slice(0, 200)}`,
    });
    return Response.json({ error: msg }, { status: 500 });
  }
}
