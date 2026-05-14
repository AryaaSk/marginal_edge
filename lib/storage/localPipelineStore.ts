import { promises as fs, existsSync } from 'node:fs';
import { join } from 'node:path';
import { nanoid } from 'nanoid';
import type {
  ActivityEntry,
  CachedArtifact,
  EvaluationResult,
  Pipeline,
  PipelineConfig,
  PipelineStatus,
  SimulationResult,
  UnknownRecord,
} from '../domain/types.ts';
import type { PipelineStore } from './types.ts';
import { pipelineDir, pipelinesRoot } from './paths.ts';

/**
 * Local-file-system implementation of PipelineStore.
 *
 * Disk layout per pipeline:
 *
 *   ~/.betfair-edge/pipelines/<id>/
 *     config.json
 *     status.json
 *     activity.log.json   (newline-delimited JSON; appended)
 *     structured.json
 *     evaluation.json
 *     simulation.json
 *
 * Cached artifacts (structured/evaluation/simulation) are envelopes:
 *   { inputHash: string, computedAt: string, body: ... }
 */
export class LocalPipelineStore implements PipelineStore {
  async list(): Promise<Pipeline[]> {
    const root = pipelinesRoot();
    if (!existsSync(root)) return [];
    const entries = await fs.readdir(root, { withFileTypes: true });
    const out: Pipeline[] = [];
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const p = await this.get(e.name);
      if (p) out.push(p);
    }
    out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return out;
  }

  async get(id: string): Promise<Pipeline | null> {
    const file = join(pipelineDir(id), 'config.json');
    if (!existsSync(file)) return null;
    try {
      const raw = await fs.readFile(file, 'utf-8');
      const parsed = JSON.parse(raw) as Pipeline;
      // Defensive: if older format had a different shape, surface as null.
      if (!parsed.config) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  async create(config: PipelineConfig): Promise<Pipeline> {
    const id = nanoid();
    const now = new Date().toISOString();
    const p: Pipeline = { id, createdAt: now, updatedAt: now, config };
    const dir = pipelineDir(id);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(join(dir, 'config.json'), JSON.stringify(p, null, 2));
    await this.setStatus(id, { stage: 'idle' });
    await this.appendActivity(id, {
      at: now,
      kind: 'system',
      message: `Pipeline "${config.name}" created.`,
    });
    return p;
  }

  async update(id: string, patch: Partial<PipelineConfig>): Promise<Pipeline> {
    const existing = await this.get(id);
    if (!existing) throw new Error(`Pipeline ${id} not found`);
    const now = new Date().toISOString();
    const updated: Pipeline = {
      ...existing,
      updatedAt: now,
      config: { ...existing.config, ...patch },
    };
    const dir = pipelineDir(id);
    await fs.writeFile(join(dir, 'config.json'), JSON.stringify(updated, null, 2));
    return updated;
  }

  async delete(id: string): Promise<void> {
    const dir = pipelineDir(id);
    if (existsSync(dir)) await fs.rm(dir, { recursive: true, force: true });
  }

  async duplicate(id: string, newName?: string): Promise<Pipeline> {
    const src = await this.get(id);
    if (!src) throw new Error(`Pipeline ${id} not found`);
    const cloneName = newName ?? `${src.config.name} (copy)`;
    // Create the new pipeline with same config.
    const cloned = await this.create({ ...src.config, name: cloneName });
    // Copy cached artifacts — since the config is identical, the inputHash on
    // each artifact will still match, and the duplicate immediately shows
    // "fresh" without needing a re-run. This is the desired UX: user can
    // inspect, then start editing.
    const [structured, evaluation, simulation] = await Promise.all([
      this.getStructured(id),
      this.getEvaluation(id),
      this.getSimulation(id),
    ]);
    if (structured) await this.setStructured(cloned.id, structured);
    if (evaluation) await this.setEvaluation(cloned.id, evaluation);
    if (simulation) await this.setSimulation(cloned.id, simulation);
    await this.appendActivity(cloned.id, {
      at: new Date().toISOString(),
      kind: 'system',
      message: `Duplicated from "${src.config.name}"; cached artifacts carried over.`,
    });
    return cloned;
  }

  async getStatus(id: string): Promise<PipelineStatus> {
    const file = join(pipelineDir(id), 'status.json');
    if (!existsSync(file)) return { stage: 'idle' };
    try {
      const raw = await fs.readFile(file, 'utf-8');
      return JSON.parse(raw) as PipelineStatus;
    } catch {
      return { stage: 'idle' };
    }
  }

  async setStatus(id: string, status: PipelineStatus): Promise<void> {
    const dir = pipelineDir(id);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(join(dir, 'status.json'), JSON.stringify(status, null, 2));
  }

  // -------- cached artifacts --------

  async getStructured(id: string): Promise<CachedArtifact<UnknownRecord[]> | null> {
    return this.readArtifact<UnknownRecord[]>(id, 'structured.json');
  }
  async setStructured(id: string, artifact: CachedArtifact<UnknownRecord[]>): Promise<void> {
    return this.writeArtifact(id, 'structured.json', artifact);
  }
  async getEvaluation(id: string): Promise<CachedArtifact<EvaluationResult> | null> {
    return this.readArtifact<EvaluationResult>(id, 'evaluation.json');
  }
  async setEvaluation(id: string, artifact: CachedArtifact<EvaluationResult>): Promise<void> {
    return this.writeArtifact(id, 'evaluation.json', artifact);
  }
  async getSimulation(id: string): Promise<CachedArtifact<SimulationResult> | null> {
    return this.readArtifact<SimulationResult>(id, 'simulation.json');
  }
  async setSimulation(id: string, artifact: CachedArtifact<SimulationResult>): Promise<void> {
    return this.writeArtifact(id, 'simulation.json', artifact);
  }

  private async readArtifact<T>(id: string, name: string): Promise<CachedArtifact<T> | null> {
    const file = join(pipelineDir(id), name);
    if (!existsSync(file)) return null;
    try {
      const raw = await fs.readFile(file, 'utf-8');
      return JSON.parse(raw) as CachedArtifact<T>;
    } catch {
      return null;
    }
  }

  private async writeArtifact<T>(id: string, name: string, body: CachedArtifact<T>): Promise<void> {
    const dir = pipelineDir(id);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(join(dir, name), JSON.stringify(body, null, 2));
  }

  // -------- activity log --------

  async appendActivity(id: string, entry: ActivityEntry): Promise<void> {
    const file = join(pipelineDir(id), 'activity.log.json');
    await fs.mkdir(pipelineDir(id), { recursive: true });
    const line = JSON.stringify(entry) + '\n';
    await fs.appendFile(file, line);
  }

  async getActivity(id: string, limit = 200): Promise<ActivityEntry[]> {
    const file = join(pipelineDir(id), 'activity.log.json');
    if (!existsSync(file)) return [];
    try {
      const raw = await fs.readFile(file, 'utf-8');
      const lines = raw.split('\n').filter(Boolean);
      const entries = lines.map((l) => JSON.parse(l) as ActivityEntry);
      entries.sort((a, b) => b.at.localeCompare(a.at));
      return entries.slice(0, limit);
    } catch {
      return [];
    }
  }
}
