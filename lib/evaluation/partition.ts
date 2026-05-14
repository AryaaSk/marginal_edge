import type { PartitionedRecords, UnknownRecord } from '../domain/types.ts';

/**
 * Three-way partition by a date-like field:
 *
 *   - betting:    record[splitField] >= splitValue
 *   - rest:       record[splitField] <  splitValue
 *   - training:   the first 80% (chronologically) of rest
 *   - validation: the last 20% (chronologically) of rest
 *
 * The 80/20 split is computed on a chronologically-sorted view of `rest`.
 * The original record order is otherwise preserved within each partition.
 *
 * Methodological contract: this partition is what enforces "no test-set
 * snooping". The user iterates `predictionCode` against `validation`; the
 * `betting` partition is reserved for final simulation only.
 *
 * Records missing or with non-string `splitField` values are routed to a
 * `dropped` list so the caller can surface them in the UI.
 */
export function partitionRecords(
  records: UnknownRecord[],
  splitField: string,
  splitValue: string,
  options: { validationFraction?: number } = {},
): PartitionedRecords & { dropped: Array<{ index: number; reason: string }> } {
  const vf = options.validationFraction ?? 0.2;

  const dropped: Array<{ index: number; reason: string }> = [];
  const rest: Array<{ idx: number; record: UnknownRecord; key: string }> = [];
  const betting: UnknownRecord[] = [];

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const v = r[splitField];
    if (typeof v !== 'string') {
      dropped.push({
        index: i,
        reason: `Missing or non-string field "${splitField}" (got ${typeof v})`,
      });
      continue;
    }
    if (v >= splitValue) {
      betting.push(r);
    } else {
      rest.push({ idx: i, record: r, key: v });
    }
  }

  // Sort `rest` chronologically (string compare on date works because we
  // require ISO YYYY-MM-DD), then take the last vf fraction as validation.
  rest.sort((a, b) => a.key.localeCompare(b.key));
  const valStart = Math.floor(rest.length * (1 - vf));
  const training = rest.slice(0, valStart).map((e) => e.record);
  const validation = rest.slice(valStart).map((e) => e.record);

  // Also sort betting chronologically for stable iteration.
  betting.sort((a, b) => {
    const av = a[splitField] as string;
    const bv = b[splitField] as string;
    return av.localeCompare(bv);
  });

  return { training, validation, betting, dropped };
}
