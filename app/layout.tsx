import type { Metadata } from 'next';
import Link from 'next/link';
import { Inter, Newsreader, JetBrains_Mono } from 'next/font/google';
import 'katex/dist/katex.min.css';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  display: 'swap',
  style: ['normal', 'italic'],
  weight: ['400', '500', '600'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Marginal Edge — A market prediction testbed',
  description:
    'An educational tool for building, training, and backtesting models that try to beat a betting market.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <header
          style={{
            background: 'rgba(250, 248, 244, 0.85)',
            borderBottom: '1px solid var(--border-soft)',
            position: 'sticky',
            top: 0,
            zIndex: 40,
            backdropFilter: 'saturate(140%) blur(8px)',
          }}
        >
          <div
            className="container-app"
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              paddingTop: 'var(--space-4)',
              paddingBottom: 'var(--space-4)',
            }}
          >
            <Link
              href="/"
              className="no-underline"
              style={{
                color: 'var(--ink)',
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: '-0.012em',
              }}
            >
              Marginal Edge
            </Link>
            <nav style={{ display: 'flex', gap: 'var(--space-6)', fontSize: 13.5 }}>
              <Link href="/" className="no-underline" style={{ color: 'var(--ink-dim)' }}>
                Pipelines
              </Link>
              <Link href="/raw" className="no-underline" style={{ color: 'var(--ink-dim)' }}>
                Raw data
              </Link>
              <Link href="/learn" className="no-underline" style={{ color: 'var(--ink-dim)' }}>
                Learn
              </Link>
            </nav>
          </div>
        </header>

        <main style={{ paddingBottom: 'var(--space-10)' }}>{children}</main>

        <footer
          style={{
            borderTop: '1px solid var(--border-soft)',
            paddingTop: 'var(--space-5)',
            paddingBottom: 'var(--space-5)',
          }}
        >
          <div
            className="container-app"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: 'var(--ink-mute)',
              gap: 'var(--space-5)',
              flexWrap: 'wrap',
            }}
          >
            <span>An educational testbed. Beat the market — or learn why you can&rsquo;t.</span>
            <Link href="/learn" className="no-underline" style={{ color: 'var(--ink-mute)' }}>
              Read the math →
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
