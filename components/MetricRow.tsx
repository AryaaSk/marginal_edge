import type { PointWithCI } from '@/lib/domain/types';

function fmt(n: number, decimals = 3, signed = false): string {
  if (!Number.isFinite(n)) return '—';
  const s = n.toFixed(decimals);
  return signed && n > 0 ? `+${s}` : s;
}

/**
 * Editorial metric: label above, big numeric value, CI underneath in mute,
 * optional Δ vs baseline with a significance pill.
 */
export function MetricRow({
  label,
  value,
  decimals = 3,
  signed = false,
  delta,
  better,
  significant,
  hint,
}: {
  label: string;
  value: PointWithCI | number;
  decimals?: number;
  signed?: boolean;
  delta?: PointWithCI;
  /** 'lower' = lower is better (log loss); 'higher' = higher is better (CLV, P&L). */
  better?: 'lower' | 'higher';
  significant?: boolean;
  hint?: string;
}) {
  const mean = typeof value === 'number' ? value : value.mean;
  const ci = typeof value === 'number' ? null : value;

  const valueTone =
    signed && mean > 0 ? 'is-positive' : signed && mean < 0 ? 'is-negative' : '';

  let deltaTone: 'positive' | 'negative' | 'neutral' = 'neutral';
  if (delta && better) {
    if (delta.mean < 0 && better === 'lower') deltaTone = 'positive';
    else if (delta.mean > 0 && better === 'higher') deltaTone = 'positive';
    else if (delta.mean !== 0) deltaTone = 'negative';
  }

  return (
    <div className="metric">
      <div className="metric-label">{label}</div>
      <div className={`metric-value ${valueTone}`}>{fmt(mean, decimals, signed)}</div>
      {ci ? (
        <div className="metric-ci">
          95% CI [{fmt(ci.ciLow, decimals)}, {fmt(ci.ciHigh, decimals)}]
        </div>
      ) : null}
      {delta ? (
        <div className="metric-delta">
          <span
            className={
              deltaTone === 'positive'
                ? 'metric-delta-positive'
                : deltaTone === 'negative'
                  ? 'metric-delta-negative'
                  : undefined
            }
          >
            Δ {fmt(delta.mean, decimals, true)}
          </span>
          <span style={{ color: 'var(--ink-mute)' }}>
            [{fmt(delta.ciLow, decimals)}, {fmt(delta.ciHigh, decimals)}]
          </span>
          {significant !== undefined ? (
            <span className={`pill ${significant ? 'pill-accent' : ''}`}>
              {significant ? 'significant' : 'not significant'}
            </span>
          ) : null}
        </div>
      ) : null}
      {hint ? <div className="metric-hint">{hint}</div> : null}
    </div>
  );
}
