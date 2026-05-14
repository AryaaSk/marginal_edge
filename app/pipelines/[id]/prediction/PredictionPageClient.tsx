'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CodeEditor } from '@/components/CodeEditor';
import { MetricRow } from '@/components/MetricRow';
import { CalibrationChart } from '@/components/CalibrationChart';
import { StalenessBadge } from '@/components/StalenessBadge';
import type { EvaluationResult } from '@/lib/domain/types';
import type { StaleState } from '@/lib/storage/staleness';

export function PredictionPageClient({
  pipelineId,
  code,
  defaultCode,
  haveStructured,
  evaluation,
  stale,
}: {
  pipelineId: string;
  code: string;
  defaultCode: string;
  haveStructured: boolean;
  evaluation: EvaluationResult | null;
  stale: StaleState;
}) {
  const router = useRouter();
  const [text, setText] = useState(code);
  const dirty = text !== code;
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(): Promise<boolean> {
    const r = await fetch(`/api/pipelines/${pipelineId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ predictionCode: text }),
    });
    if (!r.ok) {
      setError((await r.json().catch(() => ({}))).error ?? 'save failed');
      return false;
    }
    return true;
  }

  async function run() {
    setError(null);
    if (dirty) {
      const ok = await save();
      if (!ok) return;
    }
    setRunning(true);
    const r = await fetch(`/api/pipelines/${pipelineId}/prediction`, { method: 'POST' });
    setRunning(false);
    if (!r.ok) {
      setError((await r.json().catch(() => ({}))).error ?? 'run failed');
      return;
    }
    router.refresh();
  }

  return (
    <div style={{ marginTop: 'var(--space-5)' }}>
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 'var(--space-4)',
          padding: 'var(--space-4) var(--space-5)',
          marginBottom: 'var(--space-5)',
        }}
      >
        <StalenessBadge state={stale} />
        <button
          className="btn btn-primary"
          style={{ marginLeft: 'auto' }}
          onClick={run}
          disabled={running || !haveStructured}
          title={haveStructured ? '' : 'Run conversion first (Page 2)'}
        >
          {running ? 'Training…' : 'Train + Evaluate'}
        </button>
      </div>

      <div style={{ marginBottom: 'var(--space-5)' }}>
        <CodeEditor
          label="predictionCode.js"
          language="javascript"
          value={text}
          onChange={setText}
          height="300px"
          dirty={dirty}
          onSave={async () => {
            if (await save()) router.refresh();
          }}
          onRevert={() => setText(defaultCode)}
        />
      </div>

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

      {evaluation ? (
        <div className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 'var(--space-4)',
              flexWrap: 'wrap',
              marginBottom: 'var(--space-5)',
            }}
          >
            <h3 className="text-h3">
              Validation · {evaluation.numSamples} records
            </h3>
            <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>
              market baseline shown as Δ
            </div>
          </div>
          <div className="metric-strip">
            <MetricRow
              label="Log loss"
              value={evaluation.logLoss}
              delta={evaluation.vsBaseline.logLossDelta}
              better="lower"
              significant={evaluation.vsBaseline.significant}
              hint="how confident in the right answer, averaged"
            />
            <MetricRow
              label="Brier"
              value={evaluation.brier}
              delta={evaluation.vsBaseline.brierDelta}
              better="lower"
              significant={
                Math.abs(evaluation.vsBaseline.brierDelta.mean) > 0 &&
                evaluation.vsBaseline.brierDelta.ciHigh < 0
              }
              hint="mean (prediction − outcome)²"
            />
            <MetricRow
              label="Accuracy"
              value={evaluation.accuracy * 100}
              decimals={1}
              hint="top-1 match — included for intuition only"
            />
          </div>
          <div style={{ marginTop: 'var(--space-6)' }}>
            <h4
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: 'var(--ink)',
                marginBottom: 'var(--space-2)',
              }}
            >
              Calibration
            </h4>
            <p
              style={{
                fontSize: 13,
                color: 'var(--ink-mute)',
                marginBottom: 'var(--space-4)',
                maxWidth: 640,
                lineHeight: 1.6,
              }}
            >
              Each point is a bucket. Predicted probability on x, observed positive rate on y.
              A perfectly calibrated model hugs the diagonal.
            </p>
            <CalibrationChart buckets={evaluation.calibration} />
          </div>
          {evaluation.failedRecords.length > 0 && (
            <details style={{ marginTop: 'var(--space-5)' }}>
              <summary
                style={{
                  fontSize: 13,
                  color: 'var(--warning)',
                  cursor: 'pointer',
                }}
              >
                {evaluation.failedRecords.length} record(s) failed evaluation
              </summary>
              <pre style={{ marginTop: 'var(--space-3)', maxHeight: 280 }}>
                {JSON.stringify(evaluation.failedRecords.slice(0, 50), null, 2)}
              </pre>
            </details>
          )}
        </div>
      ) : (
        <div className="card" style={{ fontSize: 13, color: 'var(--ink-dim)' }}>
          {haveStructured
            ? 'No evaluation yet. Click “Train + Evaluate”.'
            : 'No structured data yet. Go back to the Data stage and run the conversion.'}
        </div>
      )}
    </div>
  );
}
