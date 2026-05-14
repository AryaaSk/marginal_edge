import type { ActivityEntry } from '@/lib/domain/types';

function kindClass(kind: ActivityEntry['kind']): string {
  switch (kind) {
    case 'conversion':
      return 'pill pill-accent';
    case 'prediction':
      return 'pill pill-warning';
    case 'simulation':
      return 'pill pill-positive';
    default:
      return 'pill';
  }
}

export function ActivityLog({ entries }: { entries: ActivityEntry[] }) {
  if (entries.length === 0) {
    return (
      <div style={{ fontSize: 13, color: 'var(--ink-mute)' }}>No activity yet.</div>
    );
  }
  return (
    <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {entries.map((e, i) => (
        <li
          key={i}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 12,
            padding: '10px 0',
            borderBottom:
              i < entries.length - 1 ? '1px solid var(--border-soft)' : 'none',
          }}
        >
          <span className={kindClass(e.kind)} style={{ flexShrink: 0 }}>
            {e.kind}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, color: 'var(--ink)', lineHeight: 1.5 }}>
              {e.message}
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: 'var(--ink-mute)',
                marginTop: 2,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {new Date(e.at).toLocaleString()}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
