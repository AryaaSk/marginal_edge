import { describe, it, expect } from 'vitest';
import { compileUserModule, mapWithErrorCapture } from '../lib/execution/runUserFunction.ts';

describe('compileUserModule — ES export syntax', () => {
  it('handles `export function NAME` syntax', () => {
    const mod = compileUserModule(`
      export function add(a, b) { return a + b; }
    `);
    const fn = mod.getExport<(a: number, b: number) => number>('add');
    expect(fn).toBeDefined();
    expect(fn!(2, 3)).toBe(5);
  });

  it('handles `export const NAME = ...` syntax', () => {
    const mod = compileUserModule(`
      export const double = (n) => n * 2;
    `);
    const fn = mod.getExport<(n: number) => number>('double');
    expect(fn).toBeDefined();
    expect(fn!(7)).toBe(14);
  });

  it('handles top-level function declarations without `export`', () => {
    const mod = compileUserModule(`
      function triple(n) { return n * 3; }
    `);
    const fn = mod.getExport<(n: number) => number>('triple');
    expect(fn).toBeDefined();
    expect(fn!(4)).toBe(12);
  });

  it('persists state between calls via top-level `let`', () => {
    const mod = compileUserModule(`
      let state = { count: 0 };
      export function tick() { state.count += 1; return state.count; }
    `);
    const tick = mod.getExport<() => number>('tick')!;
    expect(tick()).toBe(1);
    expect(tick()).toBe(2);
    expect(tick()).toBe(3);
  });

  it('isolates `Math` and `JSON` etc.', () => {
    const mod = compileUserModule(`
      export function half() { return Math.PI / 2; }
    `);
    const fn = mod.getExport<() => number>('half')!;
    expect(fn()).toBeCloseTo(Math.PI / 2, 12);
  });

  it('throws on syntax errors', () => {
    expect(() =>
      compileUserModule(`
        export function broken( {
      `),
    ).toThrow();
  });

  it('does not expose require / process / fs', () => {
    const mod = compileUserModule(`
      export function checkGlobals() {
        return {
          hasRequire: typeof require !== 'undefined',
          hasProcess: typeof process !== 'undefined',
          hasFs:      typeof fs !== 'undefined',
        };
      }
    `);
    const fn = mod.getExport<() => { hasRequire: boolean; hasProcess: boolean; hasFs: boolean }>('checkGlobals')!;
    const out = fn();
    expect(out.hasRequire).toBe(false);
    expect(out.hasProcess).toBe(false);
    expect(out.hasFs).toBe(false);
  });
});

describe('mapWithErrorCapture', () => {
  it('collects per-input errors without aborting', () => {
    const out = mapWithErrorCapture([1, 2, 3, 4], (n) => {
      if (n === 3) throw new Error('three is bad');
      return n * 10;
    });
    expect(out.outputs.map((o) => o.value)).toEqual([10, 20, 40]);
    expect(out.failed).toHaveLength(1);
    expect(out.failed[0].index).toBe(2);
    expect(out.failed[0].error).toContain('three is bad');
  });
});
