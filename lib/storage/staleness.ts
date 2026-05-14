import type { Pipeline, RawDataItem } from '../domain/types.ts';
import {
  evaluationInputHash,
  simulationInputHash,
  structuredInputHash,
  bytesHash,
} from '../caching/inputHash.ts';
import { promises as fs } from 'node:fs';

/**
 * Helpers to compute the current input hashes for the three cached artifacts.
 * The actual cached artifact stores its own inputHash; staleness is the
 * comparison.
 */

export async function rawContentHashes(items: RawDataItem[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const it of items) {
    try {
      const buf = await fs.readFile(it.contentPath);
      out[it.id] = bytesHash(buf);
    } catch {
      out[it.id] = 'missing';
    }
  }
  return out;
}

export function structuredHashOf(pipeline: Pipeline, rawHashes: Record<string, string>): string {
  return structuredInputHash({
    rawDataIds: pipeline.config.rawDataIds,
    conversionPrompt: pipeline.config.conversionPrompt,
    rawContentHashes: rawHashes,
  });
}

export function evaluationHashOf(pipeline: Pipeline, structuredHash: string): string {
  return evaluationInputHash({
    structuredHash,
    splitField: pipeline.config.splitField,
    splitValue: pipeline.config.splitValue,
    outcomeExtractor: pipeline.config.outcomeExtractor,
    oddsExtractor: pipeline.config.oddsExtractor,
    predictionCode: pipeline.config.predictionCode,
  });
}

export function simulationHashOf(
  pipeline: Pipeline,
  structuredHash: string,
  evaluationHash: string,
): string {
  return simulationInputHash({
    structuredHash,
    evaluationHash,
    splitField: pipeline.config.splitField,
    splitValue: pipeline.config.splitValue,
    outcomeExtractor: pipeline.config.outcomeExtractor,
    oddsExtractor: pipeline.config.oddsExtractor,
    predictionCode: pipeline.config.predictionCode,
    decisionCode: pipeline.config.decisionCode,
    decisionConfig: pipeline.config.decisionConfig,
    recordSummaryExtractor: pipeline.config.recordSummaryExtractor,
  });
}

export type StaleState = 'fresh' | 'stale' | 'never-run';

export function staleStateOf<T>(
  artifact: { inputHash: string; body: T } | null,
  currentHash: string,
): StaleState {
  if (!artifact) return 'never-run';
  return artifact.inputHash === currentHash ? 'fresh' : 'stale';
}
