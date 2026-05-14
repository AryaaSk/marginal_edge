import Link from 'next/link';
import { CHAPTERS } from './chapters';

export default function LearnIndex() {
  return (
    <>
      <section
        style={{
          paddingTop: 'var(--space-9)',
          paddingBottom: 'var(--space-6)',
        }}
      >
        <div className="container-app">
          <div className="container-reading">
            <span className="eyebrow" style={{ display: 'block' }}>
              The math, briefly
            </span>
            <h1
              className="display-2"
              style={{
                marginTop: 'var(--space-4)',
                fontFamily: 'var(--font-serif)',
                fontWeight: 500,
                letterSpacing: '-0.018em',
              }}
            >
              Learn
            </h1>
            <p
              className="tagline"
              style={{ marginTop: 'var(--space-4)', maxWidth: 640 }}
            >
              Seven short chapters on what it means to beat a market and how this framework
              tests for it.
            </p>
          </div>
        </div>
      </section>

      <div className="container-app">
        <hr className="rule" />
      </div>

      <section
        style={{ paddingTop: 'var(--space-6)', paddingBottom: 'var(--space-9)' }}
      >
        <div className="container-app">
          <div className="container-reading">
            <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {CHAPTERS.map((c, i) => (
                <li
                  key={c.slug}
                  style={{
                    borderBottom: '1px solid var(--border-soft)',
                  }}
                >
                  <Link
                    href={`/learn/${c.slug}`}
                    className="no-underline"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '48px 1fr',
                      gap: 'var(--space-5)',
                      padding: 'var(--space-5) 0',
                      alignItems: 'baseline',
                      color: 'var(--ink)',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-serif)',
                        fontStyle: 'italic',
                        fontSize: 14,
                        color: 'var(--ink-mute)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-serif)',
                          fontSize: 22,
                          lineHeight: 1.3,
                          fontWeight: 500,
                          letterSpacing: '-0.012em',
                          color: 'var(--ink)',
                        }}
                      >
                        {c.title}
                      </div>
                      <div
                        style={{
                          fontSize: 14.5,
                          color: 'var(--ink-dim)',
                          marginTop: 'var(--space-1)',
                          lineHeight: 1.6,
                        }}
                      >
                        {c.subtitle.replace(/\$([^$]+)\$/g, '$1')}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  );
}
