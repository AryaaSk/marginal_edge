import Link from 'next/link';
import { getStorage } from '@/lib/storage';

export default async function RawPage() {
  const { rawStore } = await getStorage();
  const items = await rawStore.list();
  return (
    <>
      <section
        style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-5)' }}
      >
        <div className="container-app">
          <span className="eyebrow" style={{ display: 'block' }}>
            What pipelines start with
          </span>
          <h1
            className="display-2"
            style={{ marginTop: 'var(--space-3)' }}
          >
            Raw data
          </h1>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 'var(--space-5)',
              marginTop: 'var(--space-4)',
              flexWrap: 'wrap',
            }}
          >
            <p
              style={{
                fontSize: 15,
                color: 'var(--ink-dim)',
                lineHeight: 1.6,
                maxWidth: 640,
              }}
            >
              Source files of any format. The bundled seed includes ten Premier League season
              CSVs; upload your own to extend the framework to other domains.
            </p>
            <Link href="/raw/new" className="btn btn-primary">
              + Upload raw data
            </Link>
          </div>
        </div>
      </section>

      <div className="container-app">
        <hr className="rule rule-firm" />
      </div>

      <section
        style={{ paddingTop: 'var(--space-5)', paddingBottom: 'var(--space-9)' }}
      >
        <div className="container-app">
          {items.length === 0 ? (
            <div
              style={{
                padding: 'var(--space-8) var(--space-6)',
                textAlign: 'center',
                fontSize: 13,
                color: 'var(--ink-mute)',
                background: 'var(--surface)',
                border: '1px solid var(--border-soft)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              No raw data yet. Upload some.
            </div>
          ) : (
            <table className="editorial">
              <colgroup>
                <col />
                <col style={{ width: '38%' }} />
                <col style={{ width: 200 }} />
                <col style={{ width: 60 }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Description</th>
                  <th>Tags</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} className="is-clickable">
                    <td>
                      <Link
                        href={`/raw/${it.id}`}
                        className="no-underline"
                        style={{
                          color: 'var(--ink)',
                          fontWeight: 500,
                          fontSize: 14.5,
                        }}
                      >
                        {it.source}
                      </Link>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11,
                          color: 'var(--ink-mute)',
                          marginTop: 2,
                        }}
                      >
                        {it.id}
                      </div>
                    </td>
                    <td style={{ fontSize: 13.5, color: 'var(--ink-dim)' }}>
                      {it.description}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {it.tags.slice(0, 3).map((t) => (
                          <span key={t} className="pill">
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="num">
                      <Link
                        href={`/raw/${it.id}`}
                        className="no-underline"
                        style={{ fontSize: 13, color: 'var(--accent)' }}
                      >
                        open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
