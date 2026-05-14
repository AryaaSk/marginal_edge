import { describe, it, expect } from 'vitest';
import { partitionRecords } from '../lib/evaluation/partition.ts';

describe('partitionRecords', () => {
  it('routes records by date to training (80%) / validation (20%) / betting', () => {
    const records = Array.from({ length: 100 }, (_, i) => ({
      date: `2020-${String(Math.floor(i / 10) + 1).padStart(2, '0')}-${String((i % 10) + 1).padStart(2, '0')}`,
      i,
    }));
    // splitValue cuts after the first 50 records (Jan-May 2020).
    const out = partitionRecords(records, 'date', '2020-06-01');
    expect(out.betting.length).toBe(50);
    expect(out.training.length + out.validation.length).toBe(50);
    // Validation should be the last 20% of the 50 pre-split records.
    expect(out.validation.length).toBe(10);
    expect(out.training.length).toBe(40);

    // Chronologically, all validation dates should be > all training dates.
    const maxTrainDate = out.training.reduce(
      (m, r) => ((r.date as string) > m ? (r.date as string) : m),
      '0000',
    );
    const minValDate = out.validation.reduce(
      (m, r) => ((r.date as string) < m ? (r.date as string) : m),
      '9999',
    );
    expect(maxTrainDate <= minValDate).toBe(true);
  });

  it('drops records missing the split field', () => {
    const records: Array<Record<string, unknown>> = [
      { date: '2020-01-01' },
      { not_date: 'foo' },
      { date: '2021-01-01' },
    ];
    const out = partitionRecords(records, 'date', '2020-12-31');
    expect(out.dropped).toHaveLength(1);
    expect(out.dropped[0].index).toBe(1);
  });

  it('handles all-before split (no betting partition)', () => {
    const records = [{ date: '2020-01-01' }, { date: '2020-02-01' }];
    const out = partitionRecords(records, 'date', '2030-01-01');
    expect(out.betting).toHaveLength(0);
    expect(out.training.length + out.validation.length).toBe(2);
  });

  it('handles all-after split (no training/validation)', () => {
    const records = [{ date: '2020-01-01' }, { date: '2020-02-01' }];
    const out = partitionRecords(records, 'date', '2010-01-01');
    expect(out.betting).toHaveLength(2);
    expect(out.training).toHaveLength(0);
    expect(out.validation).toHaveLength(0);
  });
});
