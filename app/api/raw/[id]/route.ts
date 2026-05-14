import type { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/raw/[id]'>) {
  const { id } = await ctx.params;
  const { rawStore } = await getStorage();
  const item = await rawStore.get(id);
  if (!item) return Response.json({ error: 'not found' }, { status: 404 });
  const buf = await rawStore.readContent(id);
  // Truncate preview to avoid shipping multi-MB blobs to the browser.
  const PREVIEW_MAX = 32 * 1024;
  const preview = buf.subarray(0, PREVIEW_MAX).toString('utf-8');
  return Response.json({
    item,
    preview,
    truncated: buf.length > PREVIEW_MAX,
    bytes: buf.length,
  });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<'/api/raw/[id]'>) {
  const { id } = await ctx.params;
  const { rawStore } = await getStorage();
  await rawStore.delete(id);
  return Response.json({ ok: true });
}
