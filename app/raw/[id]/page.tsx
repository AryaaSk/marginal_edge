import Link from 'next/link';
import { notFound } from 'next/navigation';
import { promises as fs } from 'node:fs';
import { getStorage } from '@/lib/storage';

export default async function RawDetailPage({ params }: PageProps<'/raw/[id]'>) {
  const { id } = await params;
  const { rawStore } = await getStorage();
  const item = await rawStore.get(id);
  if (!item) notFound();
  const stat = await fs.stat(item.contentPath).catch(() => null);
  const buf = await rawStore.readContent(id);
  const preview = buf.subarray(0, 16 * 1024).toString('utf-8');
  return (
    <section style={{ paddingTop: 'var(--space-7)', paddingBottom: 'var(--space-9)' }}>
      <div className="container-app">
        <div style={{ marginBottom: 'var(--space-5)' }}>
          <Link
            href="/raw"
            style={{
              fontSize: 12,
              color: 'var(--ink-mute)',
              textDecoration: 'none',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            ← Back to raw data
          </Link>
        </div>
        <div className="card">
          <h1
            style={{
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: '-0.015em',
              color: 'var(--ink)',
              marginBottom: 'var(--space-2)',
            }}
          >
            {item.source}
          </h1>
          <div
            style={{
              fontSize: 14,
              color: 'var(--ink-dim)',
              marginBottom: 'var(--space-4)',
            }}
          >
            {item.description}
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              marginBottom: 'var(--space-5)',
            }}
          >
            {item.tags.map((t) => (
              <span key={t} className="pill">
                {t}
              </span>
            ))}
            <span className="pill">{item.type}</span>
            {stat ? (
              <span className="pill">{(stat.size / 1024).toFixed(1)} KB</span>
            ) : null}
            <span className="pill" style={{ fontFamily: 'var(--font-mono)' }}>
              {item.id}
            </span>
          </div>
          <pre
            style={{
              fontSize: 12,
              maxHeight: 480,
              whiteSpace: 'pre',
              overflow: 'auto',
            }}
          >
            {preview}
            {buf.length > 16 * 1024
              ? `\n\n... ${(buf.length - 16 * 1024).toLocaleString()} more bytes`
              : ''}
          </pre>
        </div>
      </div>
    </section>
  );
}
