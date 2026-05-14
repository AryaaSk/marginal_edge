'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { PipelineConfig } from '@/lib/domain/types';

interface RawSummary {
  id: string;
  source: string;
  tags: string[];
  description: string;
}

const fieldLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--ink-mute)',
  marginBottom: 6,
};

const hintStyle: React.CSSProperties = {
  fontSize: 12,
  color: 'var(--ink-mute)',
  marginTop: 6,
  lineHeight: 1.5,
};

export function EventEditor({
  pipelineId,
  config,
  allRawData,
}: {
  pipelineId: string;
  config: PipelineConfig;
  allRawData: RawSummary[];
}) {
  const router = useRouter();
  const [name, setName] = useState(config.name);
  const [splitField, setSplitField] = useState(config.splitField);
  const [splitValue, setSplitValue] = useState(config.splitValue);
  const [rawDataIds, setRawDataIds] = useState<string[]>(config.rawDataIds);
  const [decisionConfig, setDecisionConfig] = useState(
    JSON.stringify(config.decisionConfig, null, 2),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const decisionConfigValid = useMemo(() => {
    try {
      JSON.parse(decisionConfig);
      return true;
    } catch {
      return false;
    }
  }, [decisionConfig]);

  async function save() {
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    if (rawDataIds.length === 0) {
      setError('Select at least one raw data item');
      return;
    }
    if (!decisionConfigValid) {
      setError('decisionConfig is not valid JSON');
      return;
    }
    setSaving(true);
    setError(null);
    const r = await fetch(`/api/pipelines/${pipelineId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name,
        splitField,
        splitValue,
        rawDataIds,
        decisionConfig: JSON.parse(decisionConfig),
      }),
    });
    setSaving(false);
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setError(j.error ?? 'save failed');
      return;
    }
    setSavedAt(new Date().toLocaleTimeString());
    router.refresh();
  }

  function toggleRaw(id: string) {
    setRawDataIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <div style={{ marginTop: 'var(--space-5)' }}>
      {/* HERO HYPOTHESIS — the most important thing on this page */}
      <section
        style={{
          borderLeft: '2px solid var(--accent)',
          padding: 'var(--space-3) 0 var(--space-3) var(--space-6)',
          marginBottom: 'var(--space-7)',
        }}
      >
        <span
          style={{
            display: 'block',
            fontFamily: 'var(--font-serif)',
            fontStyle: 'italic',
            fontSize: 12,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--accent)',
            marginBottom: 'var(--space-3)',
          }}
        >
          Your hypothesis
        </span>
        <label
          htmlFor="pipeline-hypothesis"
          style={{
            display: 'block',
            fontFamily: 'var(--font-serif)',
            fontSize: 24,
            lineHeight: 1.3,
            fontWeight: 500,
            letterSpacing: '-0.012em',
            color: 'var(--ink)',
            marginBottom: 'var(--space-4)',
          }}
        >
          Define exactly what you believe you can predict more accurately than the market.
        </label>
        <input
          id="pipeline-hypothesis"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Probability that Liverpool wins a game"
          style={{
            fontFamily: 'var(--font-serif)',
            fontStyle: 'italic',
            fontSize: 20,
            padding: '10px 14px',
            background: 'var(--surface)',
            border: '1px solid var(--border-firm)',
            borderRadius: 'var(--radius-input)',
            color: 'var(--ink)',
            width: '100%',
            maxWidth: 720,
          }}
        />
        <div
          style={{
            fontSize: 12,
            color: 'var(--ink-mute)',
            marginTop: 'var(--space-2)',
            maxWidth: 720,
            lineHeight: 1.6,
          }}
        >
          One specific event you can put a probability on. This becomes the pipeline&rsquo;s
          title everywhere — keep it crisp.
        </div>
      </section>

      <div className="card">
      <section style={{ marginBottom: 'var(--space-6)' }}>
        <label style={fieldLabelStyle}>Raw data ({rawDataIds.length} selected)</label>
        <div
          style={{
            maxHeight: 300,
            overflowY: 'auto',
            background: 'var(--surface-2)',
            border: '1px solid var(--border-soft)',
            borderRadius: 'var(--radius-input)',
            padding: 'var(--space-3)',
          }}
        >
          {allRawData.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--ink-mute)' }}>
              No raw data available; upload some first.
            </div>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {allRawData.map((r) => (
                <li
                  key={r.id}
                  style={{
                    padding: '6px 4px',
                    borderBottom: '1px solid var(--border-soft)',
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      cursor: 'pointer',
                      fontSize: 13.5,
                    }}
                  >
                    <input
                      type="checkbox"
                      style={{ marginTop: 4, width: 'auto' }}
                      checked={rawDataIds.includes(r.id)}
                      onChange={() => toggleRaw(r.id)}
                    />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontWeight: 500, color: 'var(--ink)' }}>{r.source}</span>
                      <span style={{ color: 'var(--ink-dim)', marginLeft: 8 }}>
                        {r.description}
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          gap: 4,
                          marginLeft: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        {r.tags.slice(0, 3).map((t) => (
                          <span key={t} className="pill">
                            {t}
                          </span>
                        ))}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <hr className="rule" style={{ margin: 'var(--space-6) 0' }} />

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 'var(--space-5)',
          marginBottom: 'var(--space-6)',
        }}
      >
        <div>
          <label style={fieldLabelStyle}>Split field</label>
          <input
            type="text"
            value={splitField}
            onChange={(e) => setSplitField(e.target.value)}
            placeholder="date"
            style={{ fontFamily: 'var(--font-mono)' }}
          />
          <div style={hintStyle}>field name on each record used to partition by time</div>
        </div>
        <div>
          <label style={fieldLabelStyle}>Split value</label>
          <input
            type="text"
            value={splitValue}
            onChange={(e) => setSplitValue(e.target.value)}
            placeholder="2022-08-01"
            style={{ fontFamily: 'var(--font-mono)' }}
          />
          <div style={hintStyle}>
            records before → training+validation; on/after → betting simulation
          </div>
        </div>
      </section>

      <hr className="rule" style={{ margin: 'var(--space-6) 0' }} />

      <section style={{ marginBottom: 'var(--space-5)' }}>
        <label style={fieldLabelStyle}>Decision config (free-form JSON)</label>
        <textarea
          value={decisionConfig}
          onChange={(e) => setDecisionConfig(e.target.value)}
          rows={6}
          style={{ width: '100%' }}
        />
        <div style={hintStyle}>
          Passed into <code>decide(prediction, record, config)</code>. Common fields:{' '}
          <code>defaultStake</code>, <code>commission</code>, <code>threshold</code>,{' '}
          <code>bankroll</code>.
        </div>
        {!decisionConfigValid && (
          <div style={{ fontSize: 12, color: 'var(--negative)', marginTop: 6 }}>
            Invalid JSON
          </div>
        )}
      </section>

      {error && (
        <div style={{ fontSize: 13, color: 'var(--negative)', marginBottom: 'var(--space-4)' }}>
          {error}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 'var(--space-4)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>
          {savedAt ? `Saved at ${savedAt}` : 'Unsaved changes'}
        </div>
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      </div>
    </div>
  );
}
