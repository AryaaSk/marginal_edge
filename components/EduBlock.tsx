import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Editorial note — vertical accent rule + serif eyebrow.
 *
 * Used inline on pipeline pages to give one short intuitive framing of the
 * concept that page works with, with a "read more" link out to the matching
 * /learn chapter for full depth.
 *
 * Keep the body to one or two sentences. Anything longer belongs in /learn.
 */
export function EduBlock({
  eyebrow = 'Note',
  title,
  children,
  learn,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  learn?: { href: string; label: string };
}) {
  return (
    <aside className="edu">
      <span className="edu-eyebrow">{eyebrow}</span>
      <div className="edu-title">{title}</div>
      <div className="edu-body">{children}</div>
      {learn ? (
        <div className="edu-readmore">
          <Link href={learn.href}>{learn.label} →</Link>
        </div>
      ) : null}
    </aside>
  );
}
