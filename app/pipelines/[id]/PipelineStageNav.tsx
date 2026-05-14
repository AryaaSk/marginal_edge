'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { StalenessBadge } from '@/components/StalenessBadge';
import type { StaleState } from '@/lib/storage/staleness';

interface Stage {
  key: string;
  href: string;
  label: string;
  stale?: StaleState;
}

export function PipelineStageNav({ stages }: { stages: Stage[] }) {
  const pathname = usePathname();
  return (
    <nav className="tab-row" style={{ overflowX: 'auto' }}>
      {stages.map((s) => {
        const active = pathname === s.href || pathname?.startsWith(s.href + '/');
        return (
          <Link
            key={s.key}
            href={s.href}
            className={`tab ${active ? 'tab-active' : ''} no-underline`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <span>{s.label}</span>
            {s.stale && s.stale !== 'fresh' && (
              <StalenessBadge state={s.stale} />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
