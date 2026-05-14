import { NextRequest } from 'next/server';
import { getStorage } from '@/lib/storage';

export async function GET(req: NextRequest) {
  const { rawStore } = await getStorage();
  const tagsParam = req.nextUrl.searchParams.get('tags');
  const sourceParam = req.nextUrl.searchParams.get('source');
  const items = await rawStore.list({
    tags: tagsParam ? tagsParam.split(',') : undefined,
    source: sourceParam ?? undefined,
  });
  return Response.json({ items });
}

export async function POST(req: NextRequest) {
  const { rawStore } = await getStorage();
  const ct = req.headers.get('content-type') ?? '';
  if (!ct.includes('multipart/form-data')) {
    return Response.json({ error: 'expected multipart/form-data' }, { status: 400 });
  }
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    return Response.json({ error: 'missing file field' }, { status: 400 });
  }
  const source = String(form.get('source') ?? file.name);
  const type = String(form.get('type') ?? file.type ?? 'application/octet-stream');
  const description = String(form.get('description') ?? '');
  const tagsRaw = String(form.get('tags') ?? '');
  const tags = tagsRaw ? tagsRaw.split(',').map((t) => t.trim()).filter(Boolean) : [];
  const buf = Buffer.from(await file.arrayBuffer());
  const item = await rawStore.add({ source, type, description, tags, content: buf });
  return Response.json({ item }, { status: 201 });
}
