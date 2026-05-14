import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';
import { compileUserModule } from '@/lib/execution/runUserFunction';

/**
 * POST /api/pipelines/[id]/decision
 *
 * Runs the user's `decide()` function against a list of synthetic test
 * rows. The body is { rows: Array<{ p: number, record: object }> }; we
 * return per-row outputs and any errors.
 */
export async function POST(req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]/decision'>) {
  const { id } = await ctx.params;
  const { pipelineStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) return Response.json({ error: 'pipeline not found' }, { status: 404 });

  const body = (await req.json()) as { rows?: Array<{ p: number; record: Record<string, unknown> }> };
  const rows = body.rows ?? [];

  let decide: (
    prediction: { p: number },
    record: Record<string, unknown>,
    config: Record<string, unknown>,
  ) => { action: 'BACK' | 'LAY' | 'SKIP'; stake: number };
  try {
    const mod = compileUserModule(pipeline.config.decisionCode, { filename: 'decisionCode.js' });
    const fn = mod.getExport<typeof decide>('decide');
    if (typeof fn !== 'function') {
      return Response.json({ error: 'decisionCode does not export `decide`' }, { status: 400 });
    }
    decide = fn;
  } catch (e) {
    return Response.json(
      { error: `decisionCode compile error: ${e instanceof Error ? e.message : String(e)}` },
      { status: 400 },
    );
  }

  const outputs: Array<{
    p: number;
    record: Record<string, unknown>;
    output?: { action: string; stake: number };
    error?: string;
  }> = [];
  for (const row of rows) {
    try {
      const out = decide({ p: row.p }, row.record, pipeline.config.decisionConfig ?? {});
      outputs.push({ p: row.p, record: row.record, output: out });
    } catch (e) {
      outputs.push({ p: row.p, record: row.record, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return Response.json({ outputs });
}
