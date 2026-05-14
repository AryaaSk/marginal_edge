'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CodeEditor } from '@/components/CodeEditor';

interface TestRow {
  id: string;
  p: number;
  record: string;
}

interface RunOutput {
  p: number;
  record: Record<string, unknown>;
  output?: { action: 'BACK' | 'LAY' | 'SKIP'; stake: number };
  error?: string;
}

function defaultRows(defaultRecord: string): TestRow[] {
  return [
    { id: 'r1', p: 0.5, record: defaultRecord },
    { id: 'r2', p: 0.6, record: defaultRecord },
    { id: 'r3', p: 0.4, record: defaultRecord },
    { id: 'r4', p: 0.99, record: '{"closingOddsTeamAWin":1.1,"teamA":"Liverpool"}' },
    { id: 'r5', p: 0.05, record: '{"closingOddsTeamAWin":10.0,"teamA":"Liverpool"}' },
  ];
}

export function DecisionPageClient({
  pipelineId,
  code,
  defaultCode,
  defaultRecord,
}: {
  pipelineId: string;
  code: string;
  defaultCode: string;
  defaultRecord: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(code);
  const dirty = text !== code;
  const [rows, setRows] = useState<TestRow[]>(() => defaultRows(defaultRecord));
  const [outputs, setOutputs] = useState<RunOutput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function save(): Promise<boolean> {
    const r = await fetch(`/api/pipelines/${pipelineId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ decisionCode: text }),
    });
    if (!r.ok) {
      setError((await r.json().catch(() => ({}))).error ?? 'save failed');
      return false;
    }
    return true;
  }

  const parsedRows = useMemo(() => {
    return rows.map((r) => {
      let rec: Record<string, unknown> | null = null;
      let parseErr: string | null = null;
      try {
        rec = JSON.parse(r.record) as Record<string, unknown>;
      } catch (e) {
        parseErr = e instanceof Error ? e.message : String(e);
      }
      return { ...r, parsed: rec, parseErr };
    });
  }, [rows]);

  async function runGrid() {
    setError(null);
    if (dirty) {
      const ok = await save();
      if (!ok) return;
    }
    setRunning(true);
    const valid = parsedRows.filter((r) => r.parsed && !r.parseErr);
    const r = await fetch(`/api/pipelines/${pipelineId}/decision`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rows: valid.map((v) => ({ p: v.p, record: v.parsed })) }),
    });
    setRunning(false);
    if (!r.ok) {
      setError((await r.json().catch(() => ({}))).error ?? 'run failed');
      return;
    }
    const j = await r.json();
    setOutputs(j.outputs ?? []);
  }

  // Re-run automatically when rows or text change (debounced).
  useEffect(() => {
    if (running) return;
    const t = setTimeout(() => {
      runGrid();
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, rows]);

  return (
    <div style={{ marginTop: 'var(--space-5)' }}>
      <div style={{ marginBottom: 'var(--space-5)' }}>
        <CodeEditor
          label="decisionCode.js"
          language="javascript"
          value={text}
          onChange={setText}
          height="340px"
          dirty={dirty}
          onSave={async () => {
            if (await save()) router.refresh();
          }}
          onRevert={() => setText(defaultCode)}
        />
      </div>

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
          <h3 className="text-h3">Test grid</h3>
          <button
            className="btn"
            onClick={() =>
              setRows((prev) => [
                ...prev,
                { id: 'r' + (prev.length + 1), p: 0.5, record: defaultRecord },
              ])
            }
          >
            + Add row
          </button>
        </div>

        <table className="editorial">
          <colgroup>
            <col style={{ width: 90 }} />
            <col />
            <col style={{ width: 120 }} />
            <col style={{ width: 80 }} />
            <col style={{ width: 40 }} />
          </colgroup>
          <thead>
            <tr>
              <th>p</th>
              <th>record (JSON)</th>
              <th>action</th>
              <th className="num">stake</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {parsedRows.map((row, i) => {
              const out = outputs[i];
              const action = out?.output?.action;
              const stake = out?.output?.stake;
              return (
                <tr key={row.id}>
                  <td>
                    <input
                      type="number"
                      min={0}
                      max={1}
                      step={0.01}
                      value={row.p}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, p: v } : r)),
                        );
                      }}
                      style={{
                        width: 76,
                        fontFamily: 'var(--font-mono)',
                        fontSize: 13,
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={row.record}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, record: e.target.value } : r,
                          ),
                        )
                      }
                      style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}
                    />
                    {row.parseErr && (
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--negative)',
                          marginTop: 4,
                        }}
                      >
                        JSON: {row.parseErr}
                      </div>
                    )}
                  </td>
                  <td>
                    {out?.error ? (
                      <span className="pill pill-negative">error</span>
                    ) : action ? (
                      <span
                        className={`pill ${
                          action === 'BACK'
                            ? 'pill-positive'
                            : action === 'LAY'
                              ? 'pill-accent'
                              : ''
                        }`}
                      >
                        {action}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--ink-mute)' }}>—</span>
                    )}
                    {out?.error && (
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--negative)',
                          marginTop: 4,
                        }}
                      >
                        {out.error}
                      </div>
                    )}
                  </td>
                  <td className="num">
                    {typeof stake === 'number' ? stake : '—'}
                  </td>
                  <td>
                    <button
                      className="btn btn-ghost"
                      onClick={() =>
                        setRows((prev) => prev.filter((r) => r.id !== row.id))
                      }
                      title="Remove row"
                      style={{ padding: '4px 8px', fontSize: 14 }}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {running && (
          <div
            style={{
              fontSize: 12,
              color: 'var(--ink-mute)',
              marginTop: 'var(--space-3)',
            }}
          >
            Running…
          </div>
        )}
      </div>

      {error && (
        <div
          className="card"
          style={{
            borderColor: 'rgba(163, 60, 44, 0.4)',
            color: 'var(--negative)',
            fontSize: 13,
            marginTop: 'var(--space-5)',
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
