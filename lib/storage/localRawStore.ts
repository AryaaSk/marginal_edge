import { promises as fs, existsSync } from 'node:fs';
import { join } from 'node:path';
import { nanoid } from 'nanoid';
import type { RawDataItem } from '../domain/types.ts';
import type { RawDataStore } from './types.ts';
import { rawItemDir, rawRoot } from './paths.ts';

/**
 * Local-file-system implementation of RawDataStore.
 *
 * Disk layout:
 *
 *   ~/.betfair-edge/raw/<id>/
 *     metadata.json    -- RawDataItem (minus contentPath)
 *     content          -- the raw file (any format)
 *
 * The store assumes a single user. There is no locking; concurrent writes
 * to the same item may race. (Out of scope for MVP.)
 */
export class LocalRawDataStore implements RawDataStore {
  async list(filter?: { tags?: string[]; source?: string }): Promise<RawDataItem[]> {
    const root = rawRoot();
    if (!existsSync(root)) return [];
    const entries = await fs.readdir(root, { withFileTypes: true });
    const items: RawDataItem[] = [];
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const item = await this.get(e.name);
      if (!item) continue;
      if (filter?.tags?.length && !filter.tags.some((t) => item.tags.includes(t))) continue;
      if (filter?.source && !item.source.includes(filter.source)) continue;
      items.push(item);
    }
    // Sort by fetchedAt descending (newest first) — UI-friendly default.
    items.sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt));
    return items;
  }

  async get(id: string): Promise<RawDataItem | null> {
    const dir = rawItemDir(id);
    const metaPath = join(dir, 'metadata.json');
    if (!existsSync(metaPath)) return null;
    try {
      const raw = await fs.readFile(metaPath, 'utf-8');
      const meta = JSON.parse(raw) as Omit<RawDataItem, 'contentPath'>;
      return { ...meta, contentPath: join(dir, 'content') };
    } catch {
      return null;
    }
  }

  async readContent(id: string): Promise<Buffer> {
    const dir = rawItemDir(id);
    const contentPath = join(dir, 'content');
    return fs.readFile(contentPath);
  }

  async add(opts: {
    id?: string;
    source: string;
    type: string;
    description: string;
    tags: string[];
    content: Buffer | string;
  }): Promise<RawDataItem> {
    const id = opts.id ?? nanoid();
    const dir = rawItemDir(id);
    await fs.mkdir(dir, { recursive: true });
    const contentPath = join(dir, 'content');
    await fs.writeFile(contentPath, opts.content);
    const meta: Omit<RawDataItem, 'contentPath'> = {
      id,
      source: opts.source,
      type: opts.type,
      fetchedAt: new Date().toISOString(),
      description: opts.description,
      tags: opts.tags,
    };
    await fs.writeFile(join(dir, 'metadata.json'), JSON.stringify(meta, null, 2));
    return { ...meta, contentPath };
  }

  async delete(id: string): Promise<void> {
    const dir = rawItemDir(id);
    if (existsSync(dir)) await fs.rm(dir, { recursive: true, force: true });
  }
}
