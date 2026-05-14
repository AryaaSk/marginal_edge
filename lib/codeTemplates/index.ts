import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../storage/paths.ts';

/**
 * Default seed code/prompts that ship with the project. Loaded from
 * sibling files in this directory at runtime; this lets us edit them
 * without recompiling, and lets the verification scenario read the same
 * source-of-truth strings.
 */

function read(name: string): string {
  return readFileSync(join(repoRoot(), 'lib', 'codeTemplates', name), 'utf-8');
}

export function defaultConversionPrompt(): string {
  return read('conversionPromptDefault.md');
}
export function defaultOutcomeExtractor(): string {
  return read('outcomeExtractorDefault.js');
}
export function defaultOddsExtractor(): string {
  return read('oddsExtractorDefault.js');
}
export function defaultRecordSummary(): string {
  return read('recordSummaryDefault.js');
}
export function defaultPredictionCode(): string {
  return read('predictionDefault.js');
}
export function defaultDecisionCode(): string {
  return read('decisionDefault.js');
}

export function defaultDecisionConfig(): Record<string, unknown> {
  return {
    defaultStake: 1,
    commission: 0.05,
    threshold: 0.05,
    bankroll: 100,
  };
}
