import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';
import { runClaudeConversion, loadRawForConversion } from '@/lib/execution/runClaudeConversion';
import { rawContentHashes, structuredHashOf } from '@/lib/storage/staleness';

export async function POST(req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]/convert'>) {
  const { id } = await ctx.params;
  const { pipelineStore, rawStore } = await getStorage();
  const pipeline = await pipelineStore.get(id);
  if (!pipeline) return Response.json({ error: 'pipeline not found' }, { status: 404 });

  const sample = req.nextUrl.searchParams.get('sample') === '1';

  // Resolve raw items used by this pipeline.
  const items = await Promise.all(pipeline.config.rawDataIds.map((rid) => rawStore.get(rid)));
  const rawItems = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
  if (rawItems.length === 0) {
    return Response.json({ error: 'pipeline has no raw data assigned' }, { status: 400 });
  }
  const rawData = await loadRawForConversion(
    pipeline.config.rawDataIds,
    async (rid) => {
      const r = await rawStore.get(rid);
      if (!r) return null;
      // Use the source as filename for the prompt: more meaningful than UUIDs.
      return {
        id: r.id,
        filename: r.source.replaceAll(' ', '-'),
        description: r.description,
        contentPath: r.contentPath,
      };
    },
  );

  // SSE stream of progress + the final result.
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };
      try {
        await pipelineStore.setStatus(id, {
          stage: 'converting',
          startedAt: new Date().toISOString(),
          message: sample ? 'Running sample conversion' : 'Running full conversion',
        });
        send('status', { stage: 'converting' });

        const startedAt = Date.now();
        const result = await runClaudeConversion({
          prompt: pipeline.config.conversionPrompt,
          rawData,
          requiredField: pipeline.config.splitField,
          sampleMode: sample,
          onProgress: (line) => send('progress', { line }),
        });

        // For sample mode, we surface the records but do NOT update the cache —
        // the user is just iterating on the prompt.
        if (!sample) {
          const hashes = await rawContentHashes(rawItems);
          const inputHash = structuredHashOf(pipeline, hashes);
          await pipelineStore.setStructured(id, {
            inputHash,
            computedAt: new Date().toISOString(),
            body: result.records,
          });
          await pipelineStore.appendActivity(id, {
            at: new Date().toISOString(),
            kind: 'conversion',
            message: `Conversion produced ${result.records.length} records (${result.invalid.length} invalid).`,
            details: { sample, durationMs: result.durationMs },
          });
        }
        await pipelineStore.setStatus(id, { stage: 'idle' });
        send('result', {
          sample,
          count: result.records.length,
          invalid: result.invalid,
          durationMs: result.durationMs,
          firstRecords: result.records.slice(0, 10),
          rawTextPreview: result.rawText.slice(0, 2000),
          elapsedMs: Date.now() - startedAt,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await pipelineStore.setStatus(id, {
          stage: 'error',
          message: msg,
        });
        await pipelineStore.appendActivity(id, {
          at: new Date().toISOString(),
          kind: 'conversion',
          message: `Conversion failed: ${msg.slice(0, 200)}`,
        });
        send('error', { message: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
