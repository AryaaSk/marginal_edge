'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CodeEditor } from '@/components/CodeEditor';
import { StalenessBadge } from '@/components/StalenessBadge';
import type { PipelineConfig, UnknownRecord } from '@/lib/domain/types';
import type { StaleState } from '@/lib/storage/staleness';

interface DataPageClientProps {
  pipelineId: string;
  defaults: {
    conversionPrompt: string;
    outcomeExtractor: string;
    oddsExtractor: string;
    recordSummaryExtractor: string;
  };
  config: PipelineConfig;
  rawCount: number;
  structured: {
    count: number;
    computedAt: string;
    sample: UnknownRecord[];
    inputHash: string;
  } | null;
  currentHash: string;
  evalHash: string;
  stale: StaleState;
}

type RunResult = {
  count: number;
  invalid: Array<{ index: number; reason: string; raw: unknown }>;
  durationMs: number;
  firstRecords: UnknownRecord[];
  rawTextPreview: string;
  elapsedMs: number;
  sample: boolean;
};

export function DataPageClient({
  pipelineId,
  defaults,
  config,
  rawCount,
  structured,
  currentHash,
  stale,
}: DataPageClientProps) {
  const router = useRouter();

  const [conversionPrompt, setConversionPrompt] = useState(config.conversionPrompt);
  const [outcomeExtractor, setOutcomeExtractor] = useState(config.outcomeExtractor);
  const [oddsExtractor, setOddsExtractor] = useState(config.oddsExtractor);
  const [recordSummaryExtractor, setRecordSummaryExtractor] = useState(
    config.recordSummaryExtractor ?? defaults.recordSummaryExtractor,
  );

  const promptDirty = conversionPrompt !== config.conversionPrompt;
  const outcomeDirty = outcomeExtractor !== config.outcomeExtractor;
  const oddsDirty = oddsExtractor !== config.oddsExtractor;
  const summaryDirty = recordSummaryExtractor !== (config.recordSummaryExtractor ?? '');
  const anyDirty = promptDirty || outcomeDirty || oddsDirty || summaryDirty;

  const [progress, setProgress] = useState<string[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const fields = useMemo(
    () => ({
      conversionPrompt,
      outcomeExtractor,
      oddsExtractor,
      recordSummaryExtractor,
    }),
    [conversionPrompt, outcomeExtractor, oddsExtractor, recordSummaryExtractor],
  );

  async function saveAll(): Promise<boolean> {
    const r = await fetch(`/api/pipelines/${pipelineId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(fields),
    });
    if (!r.ok) {
      setError((await r.json().catch(() => ({}))).error ?? 'save failed');
      return false;
    }
    return true;
  }

  async function runConversion(sample: boolean) {
    setError(null);
    setProgress([]);
    setResult(null);
    if (anyDirty) {
      const ok = await saveAll();
      if (!ok) return;
    }
    setRunning(true);
    try {
      const res = await fetch(`/api/pipelines/${pipelineId}/convert?sample=${sample ? 1 : 0}`, {
        method: 'POST',
      });
      if (!res.ok || !res.body) {
        setError(`HTTP ${res.status}`);
        setRunning(false);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';
        for (const e of events) {
          if (!e.trim()) continue;
          const lines = e.split('\n');
          let evt = 'message';
          let data = '';
          for (const l of lines) {
            if (l.startsWith('event:')) evt = l.slice(6).trim();
            else if (l.startsWith('data:')) data += l.slice(5).trim();
          }
          let payload: unknown = data;
          try {
            payload = JSON.parse(data);
          } catch {
            // ignore
          }
          if (evt === 'progress') {
            const line = (payload as { line: string }).line;
            setProgress((prev) => [...prev.slice(-50), line]);
          } else if (evt === 'result') {
            setResult(payload as RunResult);
          } else if (evt === 'error') {
            setError((payload as { message: string }).message);
          }
        }
      }
      router.refresh();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div style={{ marginTop: 'var(--space-5)' }}>
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 'var(--space-6)',
          padding: 'var(--space-4) var(--space-5)',
          marginBottom: 'var(--space-5)',
        }}
      >
        <div>
          <div className="metric-label">Raw items</div>
          <div className="tnum" style={{ fontSize: 22, fontWeight: 600, color: 'var(--ink)', marginTop: 4 }}>
            {rawCount}
          </div>
        </div>
        <div>
          <div className="metric-label">Cached records</div>
          <div className="tnum" style={{ fontSize: 22, fontWeight: 600, color: 'var(--ink)', marginTop: 4 }}>
            {structured ? structured.count.toLocaleString() : '—'}
          </div>
        </div>
        <div>
          <div className="metric-label">Status</div>
          <div style={{ marginTop: 6 }}>
            <StalenessBadge state={stale} />
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button
            className="btn"
            disabled={running || rawCount === 0}
            onClick={() => runConversion(true)}
            title="Run claude -p on a tiny subset to iterate on the prompt fast"
          >
            {running ? 'Working…' : 'Sample run'}
          </button>
          <button
            className="btn btn-primary"
            disabled={running || rawCount === 0}
            onClick={() => runConversion(false)}
          >
            {running ? 'Running…' : 'Full run'}
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 'var(--space-5)' }}>
        <CodeEditor
          label="conversionPrompt.md"
          language="markdown"
          value={conversionPrompt}
          onChange={setConversionPrompt}
          height="280px"
          dirty={promptDirty}
          onSave={async () => {
            if (await saveAll()) router.refresh();
          }}
          onRevert={() => setConversionPrompt(defaults.conversionPrompt)}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 'var(--space-4)',
          marginBottom: 'var(--space-5)',
        }}
      >
        <CodeEditor
          label="outcomeExtractor.js"
          language="javascript"
          value={outcomeExtractor}
          onChange={setOutcomeExtractor}
          height="200px"
          dirty={outcomeDirty}
          onSave={async () => {
            if (await saveAll()) router.refresh();
          }}
          onRevert={() => setOutcomeExtractor(defaults.outcomeExtractor)}
        />
        <CodeEditor
          label="oddsExtractor.js"
          language="javascript"
          value={oddsExtractor}
          onChange={setOddsExtractor}
          height="200px"
          dirty={oddsDirty}
          onSave={async () => {
            if (await saveAll()) router.refresh();
          }}
          onRevert={() => setOddsExtractor(defaults.oddsExtractor)}
        />
      </div>

      <div style={{ marginBottom: 'var(--space-5)' }}>
        <CodeEditor
          label="recordSummaryExtractor.js"
          language="javascript"
          value={recordSummaryExtractor}
          onChange={setRecordSummaryExtractor}
          height="140px"
          dirty={summaryDirty}
          onSave={async () => {
            if (await saveAll()) router.refresh();
          }}
          onRevert={() => setRecordSummaryExtractor(defaults.recordSummaryExtractor)}
        />
      </div>

      {progress.length > 0 && (
        <div
          className="card-2"
          style={{
            maxHeight: 160,
            overflowY: 'auto',
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            lineHeight: 1.5,
            marginBottom: 'var(--space-5)',
          }}
        >
          {progress.map((line, i) => (
            <div key={i} style={{ color: 'var(--ink-mute)' }}>
              {line}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div
          className="card"
          style={{
            borderColor: 'rgba(163, 60, 44, 0.4)',
            color: 'var(--negative)',
            fontSize: 13,
            marginBottom: 'var(--space-5)',
          }}
        >
          {error}
        </div>
      )}

      {result && (
        <div className="card" style={{ marginBottom: 'var(--space-5)' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 'var(--space-4)',
              flexWrap: 'wrap',
              marginBottom: 'var(--space-4)',
            }}
          >
            <h3 className="text-h3">
              {result.sample ? 'Sample run' : 'Full conversion'} · {result.count} records
            </h3>
            <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>
              {result.invalid.length} invalid · elapsed{' '}
              {(result.elapsedMs / 1000).toFixed(1)}s
            </div>
          </div>
          {result.firstRecords.length > 0 && (
            <pre style={{ maxHeight: 320 }}>
              {JSON.stringify(result.firstRecords, null, 2)}
            </pre>
          )}
          {result.invalid.length > 0 && (
            <details style={{ marginTop: 'var(--space-4)' }}>
              <summary style={{ fontSize: 13, color: 'var(--ink-dim)', cursor: 'pointer' }}>
                Show invalid record diagnostics
              </summary>
              <pre style={{ marginTop: 'var(--space-3)', maxHeight: 280 }}>
                {JSON.stringify(result.invalid.slice(0, 20), null, 2)}
              </pre>
            </details>
          )}
        </div>
      )}

      {structured && !result && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 'var(--space-4)',
              flexWrap: 'wrap',
              marginBottom: 'var(--space-4)',
            }}
          >
            <h3 className="text-h3">Cached structured records · {structured.count}</h3>
            <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>
              computed {new Date(structured.computedAt).toLocaleString()} · hash{' '}
              <code>{structured.inputHash.slice(0, 12)}…</code>
            </div>
          </div>
          <pre style={{ maxHeight: 320 }}>
            {JSON.stringify(structured.sample, null, 2)}
          </pre>
          <div style={{ fontSize: 12, color: 'var(--ink-mute)', marginTop: 'var(--space-3)' }}>
            current input hash: <code>{currentHash.slice(0, 12)}…</code>
          </div>
        </div>
      )}
    </div>
  );
}
