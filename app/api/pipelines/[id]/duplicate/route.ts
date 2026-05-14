import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';

export async function POST(req: NextRequest, ctx: RouteContext<'/api/pipelines/[id]/duplicate'>) {
  const { id } = await ctx.params;
  const { pipelineStore } = await getStorage();
  let name: string | undefined;
  try {
    const body = await req.json();
    name = body?.name;
  } catch {
    // ignore — empty body is fine
  }
  const p = await pipelineStore.duplicate(id, name);
  return Response.json({ pipeline: p }, { status: 201 });
}
