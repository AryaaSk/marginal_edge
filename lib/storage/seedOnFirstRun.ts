import { promises as fs, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  pipelineDir,
  pipelinesRoot,
  rawItemDir,
  rawRoot,
  seedPipelinesRoot,
  seedRawRoot,
  userDataRoot,
} from './paths.ts';

/**
 * Seed manifest schema (seed/raw/index.json):
 *
 *   {
 *     "items": [
 *       {
 *         "id": "<stable uuid>",
 *         "filename": "premier-league-2024-25.csv",
 *         "source": "football-data.co.uk E0 2024-25",
 *         "type": "text/csv",
 *         "description": "...",
 *         "tags": ["football-data.co.uk", "premier-league", "2425"]
 *       },
 *       ...
 *     ]
 *   }
 */
interface SeedManifest {
  items: Array<{
    id: string;
    filename: string;
    source: string;
    type: string;
    description: string;
    tags: string[];
    fetchedAt?: string;
  }>;
}

/**
 * Copies seed raw data and example pipelines from `seed/` into the user data
 * root (`~/.betfair-edge/`) if those entries don't already exist. Idempotent.
 *
 * Returns the number of seed items created (raw + pipelines) so the caller
 * can log meaningfully.
 */
export async function seedOnFirstRun(): Promise<{ rawAdded: number; pipelinesAdded: number }> {
  await fs.mkdir(userDataRoot(), { recursive: true });

  let rawAdded = 0;
  let pipelinesAdded = 0;

  // ---- seed raw data ----
  const rawManifestPath = join(seedRawRoot(), 'index.json');
  if (existsSync(rawManifestPath)) {
    await fs.mkdir(rawRoot(), { recursive: true });
    const manifest = JSON.parse(
      await fs.readFile(rawManifestPath, 'utf-8'),
    ) as SeedManifest;
    for (const item of manifest.items) {
      const targetDir = rawItemDir(item.id);
      if (existsSync(targetDir)) continue;
      const sourceFile = join(seedRawRoot(), item.filename);
      if (!existsSync(sourceFile)) continue;
      await fs.mkdir(targetDir, { recursive: true });
      const contentTarget = join(targetDir, 'content');
      await fs.copyFile(sourceFile, contentTarget);
      const metaTarget = join(targetDir, 'metadata.json');
      await fs.writeFile(
        metaTarget,
        JSON.stringify(
          {
            id: item.id,
            source: item.source,
            type: item.type,
            fetchedAt: item.fetchedAt ?? new Date().toISOString(),
            description: item.description,
            tags: item.tags,
          },
          null,
          2,
        ),
      );
      rawAdded++;
    }
  }

  // ---- seed pipelines ----
  if (existsSync(seedPipelinesRoot())) {
    await fs.mkdir(pipelinesRoot(), { recursive: true });
    const dirs = await fs.readdir(seedPipelinesRoot(), { withFileTypes: true });
    for (const d of dirs) {
      if (!d.isDirectory()) continue;
      const id = d.name;
      const target = pipelineDir(id);
      if (existsSync(target)) continue;
      const source = join(seedPipelinesRoot(), id);
      await copyDirectory(source, target);
      pipelinesAdded++;
    }
  }

  return { rawAdded, pipelinesAdded };
}

async function copyDirectory(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDirectory(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

/**
 * Singleton entry point used at app startup. Calls `seedOnFirstRun` once
 * per process and caches the result.
 */
let seedPromise: Promise<{ rawAdded: number; pipelinesAdded: number }> | null = null;
export async function ensureSeeded(): Promise<{ rawAdded: number; pipelinesAdded: number }> {
  if (!seedPromise) seedPromise = seedOnFirstRun();
  return seedPromise;
}
