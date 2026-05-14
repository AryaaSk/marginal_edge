import { createHash } from 'node:crypto';

/**
 * Compute a deterministic SHA-256 hash over a JSON-serialisable input.
 *
 * Canonicalisation: object keys are sorted recursively so two semantically
 * equivalent objects with different key orders produce the same hash. Arrays
 * preserve order (because the order is meaningful for our inputs).
 *
 * This is the framework's cache-invalidation primitive. Every cached
 * artifact (structured, evaluation, simulation) carries an `inputHash`
 * derived from the inputs that produced it; staleness is current hash ≠
 * cached hash. No edit-time tracking needed.
 */
export function inputHash(input: unknown): string {
  const canonical = canonicalise(input);
  const serialised = JSON.stringify(canonical);
  return createHash('sha256').update(serialised).digest('hex');
}

function canonicalise(value: unknown): unknown {
  if (value === null) return null;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalise);
  // Plain object: sort keys recursively.
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const out: Record<string, unknown> = {};
  for (const [k, v] of entries) out[k] = canonicalise(v);
  return out;
}

/** Hashes that combine raw data IDs + a conversion prompt — used for structured cache. */
export function structuredInputHash(opts: {
  rawDataIds: string[];
  conversionPrompt: string;
  rawContentHashes: Record<string, string>; // contentHash per rawDataId, so changes in source files invalidate
}): string {
  return inputHash({
    kind: 'structured',
    rawDataIds: [...opts.rawDataIds].sort(),
    conversionPrompt: opts.conversionPrompt,
    rawContentHashes: opts.rawContentHashes,
  });
}

export function evaluationInputHash(opts: {
  structuredHash: string;
  splitField: string;
  splitValue: string;
  outcomeExtractor: string;
  oddsExtractor: string;
  predictionCode: string;
}): string {
  return inputHash({ kind: 'evaluation', ...opts });
}

export function simulationInputHash(opts: {
  structuredHash: string;
  evaluationHash: string;
  splitField: string;
  splitValue: string;
  outcomeExtractor: string;
  oddsExtractor: string;
  predictionCode: string;
  decisionCode: string;
  decisionConfig: Record<string, unknown>;
  recordSummaryExtractor?: string;
}): string {
  return inputHash({ kind: 'simulation', ...opts });
}

/** Hash a file's bytes — used when computing the per-raw-item content hash. */
export function bytesHash(bytes: Buffer | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}
