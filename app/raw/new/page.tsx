'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const fieldLabel: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--ink-mute)',
  marginBottom: 6,
};

export default function NewRawPage() {
  const router = useRouter();
  const [source, setSource] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!file) {
      setError('Pick a file');
      return;
    }
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set('file', file);
    form.set('source', source || file.name);
    form.set('description', description);
    form.set('tags', tags);
    form.set('type', file.type || 'application/octet-stream');
    const r = await fetch('/api/raw', { method: 'POST', body: form });
    setBusy(false);
    if (!r.ok) {
      setError((await r.json()).error || 'upload failed');
      return;
    }
    router.push('/raw');
  }

  return (
    <section style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-9)' }}>
      <div className="container-app">
        <div className="container-form">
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
          <h1
            className="display-2"
            style={{ marginTop: 'var(--space-4)', marginBottom: 'var(--space-3)' }}
          >
            Upload raw data
          </h1>
          <p style={{ fontSize: 15, color: 'var(--ink-dim)', lineHeight: 1.6 }}>
            Any text-based source works (CSV, HTML, JSON). The conversion step uses Claude
            to extract structured records from these files at pipeline time.
          </p>

          <div className="card" style={{ marginTop: 'var(--space-6)' }}>
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={fieldLabel}>File</label>
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={fieldLabel}>Source</label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g. football-data.co.uk E0 2025-26"
              />
            </div>
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={fieldLabel}>Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Premier League 2025-26 with closing odds…"
              />
            </div>
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={fieldLabel}>Tags (comma-separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="football, premier-league, season-2526"
              />
            </div>
            {error && (
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--negative)',
                  marginBottom: 'var(--space-4)',
                }}
              >
                {error}
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 8,
              }}
            >
              <Link href="/raw" className="btn">
                Cancel
              </Link>
              <button className="btn btn-primary" onClick={submit} disabled={busy}>
                {busy ? 'Uploading…' : 'Upload'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
