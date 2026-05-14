import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';
import type { PipelineConfig } from '@/lib/domain/types';
import {
  evaluationHashOf,
  rawContentHashes,
  simulationHashOf,
  staleStateOf,
  structuredHashOf,
} from '@/lib/storage/staleness';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]'>) {
  const { id } = await ctx.params;
  const { pipelineStore, rawStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) return Response.json({ error: 'not found' }, { status: 404 });

  const items = await Promise.all(pipeline.config.rawDataIds.map((id) => rawStore.get(id)));
  const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
  const rawHashes = await rawContentHashes(rawItems);
  const structuredHash = structuredHashOf(pipeline, rawHashes);

  const structured = await pipelineStore.getStructured(id);
  const evaluation = await pipelineStore.getEvaluation(id);
  const simulation = await pipelineStore.getSimulation(id);

  const evalHash = evaluationHashOf(pipeline, structuredHash);
  const simHash = simulationHashOf(pipeline, structuredHash, evalHash);

  const status = await pipelineStore.getStatus(id);
  const activity = await pipelineStore.getActivity(id, 50);

  return Response.json({
    pipeline,
    status,
    activity,
    rawItems: rawItems.map((r) => ({
      id: r.id,
      source: r.source,
      description: r.description,
      tags: r.tags,
    })),
    hashes: {
      structured: structuredHash,
      evaluation: evalHash,
      simulation: simHash,
    },
    cached: {
      structured: structured
        ? {
            inputHash: structured.inputHash,
            computedAt: structured.computedAt,
            count: structured.body.length,
          }
        : null,
      evaluation: evaluation
        ? {
            inputHash: evaluation.inputHash,
            computedAt: evaluation.computedAt,
            body: evaluation.body,
          }
        : null,
      simulation: simulation
        ? {
            inputHash: simulation.inputHash,
            computedAt: simulation.computedAt,
            body: simulation.body,
          }
        : null,
    },
    staleness: {
      structured: staleStateOf(structured, structuredHash),
      evaluation: staleStateOf(evaluation, evalHash),
      simulation: staleStateOf(simulation, simHash),
    },
  });
}

export async function PATCH(req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]'>) {
  const { id } = await ctx.params;
  const { pipelineStore } = await getStorage();
  const patch = (await req.json()) as Partial<PipelineConfig>;
  const updated = await pipelineStore.update(id, patch);
  await pipelineStore.appendActivity(id, {
    at: new Date().toISOString(),
    kind: 'edit',
    message: `Edited fields: ${Object.keys(patch).join(', ')}`,
  });
  return Response.json({ pipeline: updated });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]'>) {
  const { id } = await ctx.params;
  const { pipelineStore } = await getStorage();
  await pipelineStore.delete(id);
  return Response.json({ ok: true });
}
