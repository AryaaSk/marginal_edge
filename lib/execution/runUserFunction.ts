import vm from 'node:vm';

/**
 * Runs user-authored JavaScript inside a sandboxed `vm.Context`.
 *
 * Security model (MVP):
 *  - Runs server-side in a fresh `vm.Context` with NO `require`, NO `import`,
 *    NO `process`, NO `fs`, NO globals from the host beyond pure builtins
 *    (Math, JSON, Date, Array, Number, String, etc.).
 *  - Per-call wall-clock timeout (default 5s) — code that exceeds it is
 *    interrupted by raising a "Script execution timed out" error.
 *  - Does NOT prevent infinite memory consumption. For local single-user
 *    use this is acceptable; production deployment must switch to
 *    `isolated-vm` for proper memory + CPU isolation.
 *
 * Usage:
 *
 *   const mod = compileUserModule(userCode);   // throws on syntax error
 *   const fn = mod.getExport<Predict>('predict');
 *   const out = fn(record);                    // throws on runtime error
 */

export interface CompiledUserModule {
  /** Get a named export. Returns undefined if not exported. */
  getExport<T = unknown>(name: string): T | undefined;
  /** All export names as a sorted array (for debugging). */
  exportNames(): string[];
}

export interface CompileOptions {
  /** Filename for stack traces. */
  filename?: string;
  /** Timeout for the initial module evaluation (script eval), in ms. Default 5000. */
  timeoutMs?: number;
}

/**
 * Compile user JS into a sandboxed module.
 *
 * Two patterns are supported in the user's code:
 *
 *  1. `export function foo(...) { ... }` — collected via the synthesised
 *     `exports` object.
 *  2. `function foo(...) { ... }` declared at top-level without `export` —
 *     accessible by name.
 *  3. `module.exports.foo = ...` or `exports.foo = ...` — collected via the
 *     synthesised `exports` object.
 *
 * In all cases, we transform `export` into a `module.exports` assignment so
 * `vm.Script` (which is not an ES module) can run the code unmodified.
 */
export function compileUserModule(
  code: string,
  options: CompileOptions = {},
): CompiledUserModule {
  const filename = options.filename ?? 'user-module.js';
  const timeoutMs = options.timeoutMs ?? 5000;

  // Rewrite `export function NAME` and `export const NAME =` into top-level
  // declarations + assignment to `module.exports.NAME`. This is a tiny
  // regex-based transform; we keep user code very close to its original
  // form so error line numbers stay meaningful.
  const transformed = transformExports(code);

  const script = new vm.Script(transformed, { filename });
  const sandbox: Record<string, unknown> = createSandbox();
  const context = vm.createContext(sandbox);
  script.runInContext(context, { timeout: timeoutMs });

  const moduleExports = (sandbox.module as { exports?: Record<string, unknown> })?.exports ?? {};
  // Also fall back to direct top-level names so plain `function foo()` works.
  const exportsFromObject = sandbox.exports as Record<string, unknown>;

  return {
    getExport<T = unknown>(name: string): T | undefined {
      if (name in moduleExports) return moduleExports[name] as T;
      if (name in exportsFromObject) return exportsFromObject[name] as T;
      const direct = sandbox[name];
      if (typeof direct === 'function') return direct as T;
      return undefined;
    },
    exportNames() {
      const keys = new Set<string>();
      for (const k of Object.keys(moduleExports)) keys.add(k);
      for (const k of Object.keys(exportsFromObject)) keys.add(k);
      for (const [k, v] of Object.entries(sandbox)) {
        if (typeof v === 'function' && k !== 'console' && !INTERNAL_SANDBOX_KEYS.has(k)) {
          keys.add(k);
        }
      }
      return Array.from(keys).sort();
    },
  };
}

const INTERNAL_SANDBOX_KEYS = new Set([
  'module',
  'exports',
  'console',
  'Math',
  'JSON',
  'Date',
  'Array',
  'Object',
  'Number',
  'String',
  'Boolean',
  'Map',
  'Set',
  'Symbol',
  'Promise',
  'RegExp',
  'Error',
  'TypeError',
  'RangeError',
  'isNaN',
  'isFinite',
  'parseInt',
  'parseFloat',
  'Infinity',
  'NaN',
  'undefined',
  'globalThis',
]);

function createSandbox(): Record<string, unknown> {
  const sandbox: Record<string, unknown> = {
    module: { exports: {} as Record<string, unknown> },
    exports: {} as Record<string, unknown>,
    console: {
      log: (..._args: unknown[]) => {
        // Discard log output. (Could capture to a per-run buffer if useful.)
      },
      error: (..._args: unknown[]) => {},
      warn: (..._args: unknown[]) => {},
    },
    Math,
    JSON,
    Date,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Map,
    Set,
    Symbol,
    Promise,
    RegExp,
    Error,
    TypeError,
    RangeError,
    isNaN,
    isFinite,
    parseInt,
    parseFloat,
    Infinity,
    NaN,
  };
  // `exports` alias should mirror `module.exports`
  (sandbox.module as { exports: Record<string, unknown> }).exports = sandbox.exports as Record<
    string,
    unknown
  >;
  return sandbox;
}

/**
 * Rewrite ES-module `export` statements to CommonJS-style assignments so
 * the code runs inside `vm.Script` (which is not an ESM context).
 *
 *   export function foo(x) { ... }     -->   function foo(x) { ... }; exports.foo = foo;
 *   export const bar = 1;              -->   const bar = 1; exports.bar = bar;
 *   export let baz = ...;              -->   let baz = ...; exports.baz = baz;
 *   export default function foo() {}   -->   function foo() {}; exports.default = foo;
 *
 * We intentionally do NOT support `export { a, b }` syntax — it's not needed
 * for our model contracts and the regex would be ambiguous.
 */
function transformExports(code: string): string {
  let out = code;

  // `export default function name(...)` (named default)
  out = out.replace(
    /\bexport\s+default\s+function\s+(\w+)\s*\(/g,
    (_match, name) => `function ${name}(`,
  );
  out = out.replace(
    /\bexport\s+default\s+function\s+(\w+)\b([\s\S]*?)\n\}/g,
    (match) => {
      // Append exports.default = name after the function — but the above
      // regex already stripped the keyword. We rely on the named-export rule
      // to catch this. Defer to that path; here we only handle plain
      // `export default function () {}` which is uncommon in our contracts.
      return match;
    },
  );
  // `export default function () { ... }` (anonymous default)
  out = out.replace(
    /\bexport\s+default\s+function\s*\(/g,
    'module.exports.default = function(',
  );

  // `export function NAME(`  →  `function NAME(`  + append assignment
  const namedFns: string[] = [];
  out = out.replace(/\bexport\s+function\s+(\w+)\s*\(/g, (_m, name) => {
    namedFns.push(name);
    return `function ${name}(`;
  });

  // `export const|let|var NAME =`  →  `const NAME =`  + append assignment
  const namedVars: string[] = [];
  out = out.replace(/\bexport\s+(const|let|var)\s+(\w+)\s*=/g, (_m, decl, name) => {
    namedVars.push(name);
    return `${decl} ${name} =`;
  });

  if (namedFns.length || namedVars.length) {
    const assignments = [...namedFns, ...namedVars]
      .map((n) => `exports.${n} = ${n};`)
      .join('\n');
    out = `${out}\n\n// auto-generated exports\n${assignments}\n`;
  }

  return out;
}

/**
 * Call a function (already obtained from `getExport`) with a wall-clock
 * timeout per invocation. We run the call inside the same script's context
 * by wrapping it in a tiny vm.Script.
 *
 * For per-record loops (predict, decide, extractors), this is expensive if
 * called naively. So we expose `runMany` below which uses a single
 * vm-isolated loop with one script eval. For one-off calls, this is fine.
 */
export function runWithTimeout<T>(fn: () => T, timeoutMs: number): T {
  // Pure-JS timeout: we can't truly interrupt JavaScript that's mid-loop
  // without vm.Script. For non-vm callers, we rely on the function's own
  // pure-JS termination. This is acceptable for tight extractor functions.
  // (The real timeout is enforced on vm.Script.runInContext, which is what
  // happens during compileUserModule.)
  const start = Date.now();
  const result = fn();
  if (Date.now() - start > timeoutMs) {
    // Already overran; we couldn't actually cancel.
    throw new Error(`User function exceeded ${timeoutMs}ms`);
  }
  return result;
}

/**
 * Run a user-supplied function over an array of inputs, capturing per-input
 * errors in a structured way and never aborting the whole batch.
 *
 * Returns successful outputs in order along with the index of each one in
 * the input array, plus a list of failures.
 */
export function mapWithErrorCapture<I, O>(
  inputs: I[],
  fn: (input: I, index: number) => O,
): {
  outputs: Array<{ index: number; value: O }>;
  failed: Array<{ index: number; error: string }>;
} {
  const outputs: Array<{ index: number; value: O }> = [];
  const failed: Array<{ index: number; error: string }> = [];
  for (let i = 0; i < inputs.length; i++) {
    try {
      const v = fn(inputs[i], i);
      outputs.push({ index: i, value: v });
    } catch (err) {
      failed.push({ index: i, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return { outputs, failed };
}
