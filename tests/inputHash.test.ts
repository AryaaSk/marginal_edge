import { describe, it, expect } from 'vitest';
import {
  inputHash,
  structuredInputHash,
  evaluationInputHash,
  simulationInputHash,
  bytesHash,
} from '../lib/caching/inputHash.ts';

describe('inputHash', () => {
  it('is deterministic for the same input', () => {
    const h1 = inputHash({ a: 1, b: 'two', c: [3, 4] });
    const h2 = inputHash({ a: 1, b: 'two', c: [3, 4] });
    expect(h1).toBe(h2);
  });

  it('is key-order independent for objects', () => {
    const h1 = inputHash({ a: 1, b: 2, c: 3 });
    const h2 = inputHash({ c: 3, a: 1, b: 2 });
    expect(h1).toBe(h2);
  });

  it('is order-sensitive for arrays', () => {
    expect(inputHash([1, 2, 3])).not.toBe(inputHash([3, 2, 1]));
  });

  it('changes when any nested value changes', () => {
    const h1 = inputHash({ a: { x: 1, y: 2 } });
    const h2 = inputHash({ a: { x: 1, y: 3 } });
    expect(h1).not.toBe(h2);
  });

  it('treats undefined the same as a missing key', () => {
    expect(inputHash({ a: 1, b: undefined })).toBe(inputHash({ a: 1 }));
  });

  it('produces 64-hex-char output (SHA-256)', () => {
    expect(inputHash('anything')).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe('structuredInputHash', () => {
  it('is invariant to rawDataIds order', () => {
    const a = structuredInputHash({
      rawDataIds: ['x', 'y', 'z'],
      conversionPrompt: 'p',
      rawContentHashes: { x: 'A', y: 'B', z: 'C' },
    });
    const b = structuredInputHash({
      rawDataIds: ['z', 'x', 'y'],
      conversionPrompt: 'p',
      rawContentHashes: { x: 'A', y: 'B', z: 'C' },
    });
    expect(a).toBe(b);
  });

  it('changes when the prompt changes', () => {
    const a = structuredInputHash({
      rawDataIds: ['x'],
      conversionPrompt: 'p1',
      rawContentHashes: { x: 'A' },
    });
    const b = structuredInputHash({
      rawDataIds: ['x'],
      conversionPrompt: 'p2',
      rawContentHashes: { x: 'A' },
    });
    expect(a).not.toBe(b);
  });

  it('changes when a raw file content hash changes', () => {
    const a = structuredInputHash({
      rawDataIds: ['x'],
      conversionPrompt: 'p',
      rawContentHashes: { x: 'A' },
    });
    const b = structuredInputHash({
      rawDataIds: ['x'],
      conversionPrompt: 'p',
      rawContentHashes: { x: 'B' },
    });
    expect(a).not.toBe(b);
  });
});

describe('evaluationInputHash + simulationInputHash', () => {
  const base = {
    structuredHash: 'S',
    splitField: 'date',
    splitValue: '2022-08-01',
    outcomeExtractor: 'o',
    oddsExtractor: 'odds',
    predictionCode: 'p',
  };
  it('evaluation hash changes with any input', () => {
    const base_h = evaluationInputHash(base);
    expect(evaluationInputHash({ ...base, predictionCode: 'p2' })).not.toBe(base_h);
    expect(evaluationInputHash({ ...base, splitValue: '2023-01-01' })).not.toBe(base_h);
  });

  it('simulation hash inherits all inputs', () => {
    const simBase = {
      ...base,
      evaluationHash: 'E',
      decisionCode: 'd',
      decisionConfig: { stake: 1 },
    };
    const h0 = simulationInputHash(simBase);
    expect(simulationInputHash({ ...simBase, decisionConfig: { stake: 2 } })).not.toBe(h0);
    expect(simulationInputHash({ ...simBase, recordSummaryExtractor: 'rs' })).not.toBe(h0);
  });
});

describe('bytesHash', () => {
  it('hashes string and buffer identically', () => {
    expect(bytesHash('hello')).toBe(bytesHash(Buffer.from('hello')));
  });
});
