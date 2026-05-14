import Link from 'next/link';
import { notFound } from 'next/navigation';
import katex from 'katex';
import { BY_SLUG, CHAPTERS } from '../chapters';

export default async function ChapterPage({ params }: PageProps<'/learn/[chapter]'>) {
  const { chapter } = await params;
  const c = BY_SLUG[chapter];
  if (!c) notFound();

  const index = CHAPTERS.findIndex((x) => x.slug === c.slug);
  const prev = c.prev ? BY_SLUG[c.prev] : null;
  const next = c.next ? BY_SLUG[c.next] : null;

  return (
    <article>
      <section
        style={{ paddingTop: 'var(--space-9)', paddingBottom: 'var(--space-6)' }}
      >
        <div className="container-app">
          <div className="container-reading">
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <Link
                href="/learn"
                style={{
                  fontSize: 12,
                  color: 'var(--ink-mute)',
                  textDecoration: 'none',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                ← All chapters
              </Link>
            </div>
            <span
              className="eyebrow"
              style={{ display: 'block', color: 'var(--accent)' }}
            >
              Chapter {String(index + 1).padStart(2, '0')}
            </span>
            <h1
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 44,
                lineHeight: 1.1,
                letterSpacing: '-0.022em',
                fontWeight: 500,
                color: 'var(--ink)',
                marginTop: 'var(--space-4)',
              }}
            >
              {c.title}
            </h1>
            <p
              className="tagline"
              style={{ marginTop: 'var(--space-4)', maxWidth: 580 }}
              dangerouslySetInnerHTML={{ __html: renderInline(c.subtitle) }}
            />
          </div>
        </div>
      </section>

      <div className="container-app">
        <hr className="rule" />
      </div>

      <section style={{ paddingTop: 'var(--space-7)', paddingBottom: 'var(--space-9)' }}>
        <div className="container-app">
          <div className="container-reading prose-reading">
            {renderBody(c.body)}
          </div>
        </div>
      </section>

      <div className="container-app">
        <div className="container-reading">
          <hr className="rule" style={{ marginBottom: 'var(--space-5)' }} />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 'var(--space-5)',
              fontSize: 13,
            }}
          >
            {prev ? (
              <Link href={`/learn/${prev.slug}`} className="no-underline">
                <span
                  style={{
                    display: 'block',
                    fontSize: 11,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: 'var(--ink-mute)',
                  }}
                >
                  ← Previous
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 17,
                    color: 'var(--ink)',
                  }}
                >
                  {prev.title}
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                href={`/learn/${next.slug}`}
                className="no-underline"
                style={{ textAlign: 'right' }}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: 11,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: 'var(--ink-mute)',
                  }}
                >
                  Next →
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 17,
                    color: 'var(--ink)',
                  }}
                >
                  {next.title}
                </span>
              </Link>
            ) : (
              <span />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/* ---------------------------------------------------------------------------
   Light-markup renderer with KaTeX
   --------------------------------------------------------------------------- */

function renderBody(text: string): React.ReactNode[] {
  const lines = text.replace(/^\n/, '').split('\n');
  const out: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Display math: `$$...$$` (possibly multi-line)
    if (line.trim().startsWith('$$')) {
      const buf: string[] = [];
      const inner = line.trim().slice(2);
      // Same-line case: $$ ... $$
      if (inner.endsWith('$$') && inner.length >= 2) {
        const expr = inner.slice(0, -2).trim();
        out.push(
          <div
            key={key++}
            dangerouslySetInnerHTML={{ __html: renderMath(expr, true) }}
          />,
        );
        i++;
        continue;
      }
      if (inner) buf.push(inner);
      i++;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        const last = lines[i].trim();
        const tail = last.slice(0, last.length - 2);
        if (tail) buf.push(tail);
        i++;
      }
      out.push(
        <div
          key={key++}
          dangerouslySetInnerHTML={{ __html: renderMath(buf.join('\n'), true) }}
        />,
      );
      continue;
    }

    if (line.startsWith('## ')) {
      out.push(
        <h2 key={key++} dangerouslySetInnerHTML={{ __html: renderInline(line.slice(3)) }} />,
      );
      i++;
      continue;
    }
    if (line.startsWith('### ')) {
      out.push(
        <h3 key={key++} dangerouslySetInnerHTML={{ __html: renderInline(line.slice(4)) }} />,
      );
      i++;
      continue;
    }

    if (line.startsWith('```')) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      i++;
      out.push(<pre key={key++}>{buf.join('\n')}</pre>);
      continue;
    }

    if (line.trim() === '') {
      i++;
      continue;
    }

    if (
      line.trim().startsWith('|') &&
      lines[i + 1] &&
      /^\s*\|[-:|\s]+\|\s*$/.test(lines[i + 1])
    ) {
      const header = line
        .trim()
        .slice(1, -1)
        .split('|')
        .map((s) => s.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(
          lines[i]
            .trim()
            .slice(1, -1)
            .split('|')
            .map((s) => s.trim()),
        );
        i++;
      }
      out.push(
        <table key={key++}>
          <thead>
            <tr>
              {header.map((h, j) => (
                <th key={j} dangerouslySetInnerHTML={{ __html: renderInline(h) }} />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, j) => (
              <tr key={j}>
                {r.map((cell, k) => (
                  <td key={k} dangerouslySetInnerHTML={{ __html: renderInline(cell) }} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>,
      );
      continue;
    }

    if (/^[-*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i])) {
        items.push(lines[i].slice(2));
        i++;
      }
      out.push(
        <ul key={key++}>
          {items.map((s, j) => (
            <li key={j} dangerouslySetInnerHTML={{ __html: renderInline(s) }} />
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ''));
        i++;
      }
      out.push(
        <ol key={key++}>
          {items.map((s, j) => (
            <li key={j} dangerouslySetInnerHTML={{ __html: renderInline(s) }} />
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    const buf: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('## ') &&
      !lines[i].startsWith('### ') &&
      !lines[i].startsWith('```') &&
      !lines[i].trim().startsWith('$$') &&
      !/^[-*]\s/.test(lines[i]) &&
      !/^\d+\.\s/.test(lines[i]) &&
      !lines[i].trim().startsWith('|')
    ) {
      buf.push(lines[i]);
      i++;
    }
    out.push(
      <p key={key++} dangerouslySetInnerHTML={{ __html: renderInline(buf.join(' ')) }} />,
    );
  }

  return out;
}

/** Inline rendering with KaTeX support, bold, italic, code, HTML escaping. */
function renderInline(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === '$') {
      const end = text.indexOf('$', i + 1);
      if (end > i) {
        out += renderMath(text.slice(i + 1, end), false);
        i = end + 1;
        continue;
      }
    }
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i) {
        out += `<code>${escapeHtml(text.slice(i + 1, end))}</code>`;
        i = end + 1;
        continue;
      }
    }
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      if (end > i) {
        out += `<strong>${escapeHtml(text.slice(i + 2, end))}</strong>`;
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '*') {
      const end = text.indexOf('*', i + 1);
      if (end > i) {
        out += `<em>${escapeHtml(text.slice(i + 1, end))}</em>`;
        i = end + 1;
        continue;
      }
    }
    out += escapeHtml(text[i]);
    i++;
  }
  return out;
}

function renderMath(expr: string, display: boolean): string {
  try {
    return katex.renderToString(expr, {
      displayMode: display,
      throwOnError: false,
      strict: 'ignore',
      output: 'html',
    });
  } catch {
    return `<code>${escapeHtml(expr)}</code>`;
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
