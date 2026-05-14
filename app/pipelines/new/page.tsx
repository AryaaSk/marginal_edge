'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NewPipelinePage() {
  const router = useRouter();
  const [name, setName] = useState('Untitled pipeline');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setErr(null);
    const r = await fetch('/api/pipelines', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!r.ok) {
      setErr((await r.json().catch(() => ({}))).error ?? 'create failed');
      setBusy(false);
      return;
    }
    const { pipeline } = await r.json();
    router.push(`/pipelines/${pipeline.id}/event`);
  }

  return (
    <section style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-9)' }}>
      <div className="container-app">
        <div className="container-form">
          <Link
            href="/"
            style={{
              fontSize: 12,
              color: 'var(--ink-mute)',
              textDecoration: 'none',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            ← Back to pipelines
          </Link>
          <h1
            className="display-2"
            style={{ marginTop: 'var(--space-4)', marginBottom: 'var(--space-3)' }}
          >
            New pipeline
          </h1>
          <p style={{ fontSize: 15, color: 'var(--ink-dim)', lineHeight: 1.65 }}>
            Starts with sensible defaults — conversion prompt for Liverpool match data,
            market-implied baseline as the prediction, threshold rule as the decision.
            Iterate from there.
          </p>

          <div className="card" style={{ marginTop: 'var(--space-6)' }}>
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: 11,
                  fontWeight: 500,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'var(--ink-mute)',
                  marginBottom: 6,
                }}
              >
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            {err && (
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--negative)',
                  marginBottom: 'var(--space-4)',
                }}
              >
                {err}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={create} disabled={busy}>
                {busy ? 'Creating…' : 'Create pipeline'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
