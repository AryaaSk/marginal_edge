import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import type { UnknownRecord } from '../domain/types.ts';

/**
 * Software-3.0 conversion runner.
 *
 * Calls the local `claude -p` CLI with the pipeline's conversion prompt plus
 * an inline copy of each referenced raw data file. Asks for a JSON array of
 * records as output. Parses and validates the result.
 *
 * The pinned model is exposed as `CLAUDE_MODEL` in the environment; if
 * unset, defaults to 'haiku' (fastest, cheapest, sufficient for structured
 * extraction). Override per-pipeline via the env var at run-time.
 */

export interface ConversionInput {
  prompt: string;
  /** Resolved raw data: { filename → content as text } */
  rawData: Array<{ id: string; filename: string; content: string; description: string }>;
  /** Required: the field name the pipeline expects on each output record. */
  requiredField: string;
  /** Sample mode runs the prompt on only the first 1-2 raw files. */
  sampleMode?: boolean;
  /** Override the model. */
  model?: string;
  /** Optional progress callback (line of stdout / stderr from claude). */
  onProgress?: (line: string) => void;
  /** Cap on total seconds before we kill the process. */
  timeoutSeconds?: number;
}

export interface ConversionOutput {
  records: UnknownRecord[];
  /** Records that were returned but failed validation (missing required field, etc.). */
  invalid: Array<{ index: number; reason: string; raw: unknown }>;
  /** Raw text returned by Claude (for debugging). */
  rawText: string;
  /** Wall-clock duration in ms. */
  durationMs: number;
}

const CLAUDE_DEFAULT_MODEL = process.env.CLAUDE_MODEL ?? 'haiku';

/** Build the full prompt sent to `claude -p`. */
export function buildConversionPrompt(opts: {
  userPrompt: string;
  rawData: Array<{ id: string; filename: string; content: string; description: string }>;
  requiredField: string;
  sampleMode: boolean;
}): string {
  const parts: string[] = [];
  parts.push(
    'You are a deterministic data-conversion engine. Your job is to read the raw input files and produce a JSON array of structured records as instructed by the user.',
  );
  parts.push('');
  parts.push('### User instructions');
  parts.push(opts.userPrompt.trim());
  parts.push('');
  parts.push('### Raw data files');
  for (const f of opts.rawData) {
    parts.push(`---`);
    parts.push(`File ID: ${f.id}`);
    parts.push(`Filename: ${f.filename}`);
    parts.push(`Description: ${f.description}`);
    parts.push('Content:');
    parts.push('```');
    parts.push(f.content);
    parts.push('```');
  }
  parts.push('---');
  parts.push('');
  parts.push('### Output requirements');
  parts.push(
    `Return ONLY a single JSON array as your entire response. No prose before or after, no markdown code fences. Each object in the array MUST include a "${opts.requiredField}" field (used by the framework to partition records).`,
  );
  if (opts.sampleMode) {
    parts.push(
      'SAMPLE MODE: emit at most 20 records as a small representative sample. Quality and structure of the records is what we are testing here.',
    );
  }
  parts.push(
    'If you cannot produce valid output, return an empty array []. Do not invent records or fields.',
  );
  return parts.join('\n');
}

export async function runClaudeConversion(input: ConversionInput): Promise<ConversionOutput> {
  const startedAt = Date.now();
  // In sample mode, only use the first 2 raw files.
  const data = input.sampleMode ? input.rawData.slice(0, 2) : input.rawData;
  const fullPrompt = buildConversionPrompt({
    userPrompt: input.prompt,
    rawData: data,
    requiredField: input.requiredField,
    sampleMode: input.sampleMode ?? false,
  });

  const model = input.model ?? CLAUDE_DEFAULT_MODEL;
  const timeoutMs = (input.timeoutSeconds ?? 240) * 1000;

  const args = [
    '-p',
    '--output-format',
    'json',
    '--model',
    model,
    '--dangerously-skip-permissions',
  ];

  input.onProgress?.(`Invoking claude -p (model=${model}, files=${data.length}, sample=${!!input.sampleMode})`);

  const rawText = await runCommand('claude', args, fullPrompt, timeoutMs, input.onProgress);

  let parsedEnvelope: unknown;
  try {
    parsedEnvelope = JSON.parse(rawText);
  } catch (e) {
    throw new Error(
      `claude returned non-JSON envelope (length ${rawText.length}): ${
        e instanceof Error ? e.message : String(e)
      }\nFirst 300 chars: ${rawText.slice(0, 300)}`,
    );
  }

  // The `--output-format json` envelope is an object with a `result` field
  // (which contains the assistant's text response).
  const innerText: string =
    (parsedEnvelope as { result?: string }).result ?? String(parsedEnvelope);

  // Try to find the JSON array. Tolerate a leading prose run or code fences.
  const arrayText = extractJsonArray(innerText);
  let parsedArray: unknown;
  try {
    parsedArray = JSON.parse(arrayText);
  } catch (e) {
    throw new Error(
      `claude inner text was not valid JSON array: ${
        e instanceof Error ? e.message : String(e)
      }\nFirst 500 chars: ${innerText.slice(0, 500)}`,
    );
  }
  if (!Array.isArray(parsedArray)) {
    throw new Error(`Expected JSON array, got ${typeof parsedArray}`);
  }

  const records: UnknownRecord[] = [];
  const invalid: Array<{ index: number; reason: string; raw: unknown }> = [];
  for (let i = 0; i < parsedArray.length; i++) {
    const r = parsedArray[i];
    if (typeof r !== 'object' || r === null || Array.isArray(r)) {
      invalid.push({ index: i, reason: 'not an object', raw: r });
      continue;
    }
    if (!(input.requiredField in r)) {
      invalid.push({
        index: i,
        reason: `missing required field "${input.requiredField}"`,
        raw: r,
      });
      continue;
    }
    records.push(r as UnknownRecord);
  }

  return {
    records,
    invalid,
    rawText: innerText,
    durationMs: Date.now() - startedAt,
  };
}

/** Spawn a child process, pipe the prompt to stdin, capture stdout. */
function runCommand(
  cmd: string,
  args: string[],
  stdin: string,
  timeoutMs: number,
  onProgress?: (line: string) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill('SIGTERM');
      reject(new Error(`${cmd} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    proc.stdout.setEncoding('utf-8');
    proc.stderr.setEncoding('utf-8');
    proc.stdout.on('data', (chunk: string) => {
      stdout += chunk;
      if (onProgress) {
        // surface only complete lines to keep noise down
        const lines = chunk.split('\n').filter(Boolean);
        for (const l of lines.slice(-3)) onProgress(`stdout: ${l.slice(0, 120)}`);
      }
    });
    proc.stderr.on('data', (chunk: string) => {
      stderr += chunk;
      if (onProgress) {
        const lines = chunk.split('\n').filter(Boolean);
        for (const l of lines.slice(-3)) onProgress(`stderr: ${l.slice(0, 120)}`);
      }
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`${cmd} exited with code ${code}. stderr: ${stderr.slice(0, 400)}`));
      } else {
        resolve(stdout);
      }
    });

    proc.stdin.write(stdin);
    proc.stdin.end();
  });
}

/**
 * Extract the first top-level JSON array from a string. Tolerates leading
 * prose, code fences, and trailing junk.
 */
export function extractJsonArray(text: string): string {
  // Try to find a fenced ```json block first.
  const fenceMatch = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  if (fenceMatch) {
    const inner = fenceMatch[1].trim();
    if (inner.startsWith('[')) return inner;
  }
  // Fall back: scan for first '[' and find matching ']' by bracket depth,
  // respecting string literals.
  const start = text.indexOf('[');
  if (start === -1) return text;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (c === '\\' && inString) {
      escape = true;
      continue;
    }
    if (c === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (c === '[') depth++;
    else if (c === ']') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return text.slice(start);
}

/** Helper to load raw data items by ID for the conversion runner. */
export async function loadRawForConversion(
  ids: string[],
  resolver: (id: string) => Promise<{ id: string; filename: string; description: string; contentPath: string } | null>,
): Promise<Array<{ id: string; filename: string; content: string; description: string }>> {
  const out = [];
  for (const id of ids) {
    const item = await resolver(id);
    if (!item) continue;
    const content = await fs.readFile(item.contentPath, 'utf-8');
    out.push({
      id: item.id,
      filename: item.filename,
      content,
      description: item.description,
    });
  }
  return out;
}
