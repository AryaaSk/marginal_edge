import type {
  ActivityEntry,
  CachedArtifact,
  EvaluationResult,
  Pipeline,
  PipelineConfig,
  PipelineStatus,
  RawDataItem,
  SimulationResult,
  UnknownRecord,
} from '../domain/types.ts';

/**
 * Storage interfaces. The framework code talks to these and never to the
 * file system directly, so backends can be swapped (Vercel Blob, Supabase,
 * S3) without changing domain logic.
 */

export interface RawDataStore {
  list(filter?: { tags?: string[]; source?: string }): Promise<RawDataItem[]>;
  get(id: string): Promise<RawDataItem | null>;
  readContent(id: string): Promise<Buffer>;
  /** Add a new raw data item. Returns the assigned ID. */
  add(opts: {
    id?: string; // optional override (used for seed manifest with stable UUIDs)
    source: string;
    type: string;
    description: string;
    tags: string[];
    content: Buffer | string;
  }): Promise<RawDataItem>;
  delete(id: string): Promise<void>;
}

export interface PipelineStore {
  list(): Promise<Pipeline[]>;
  get(id: string): Promise<Pipeline | null>;
  create(config: PipelineConfig): Promise<Pipeline>;
  update(id: string, patch: Partial<PipelineConfig>): Promise<Pipeline>;
  delete(id: string): Promise<void>;
  duplicate(id: string, newName?: string): Promise<Pipeline>;

  // Status (live, not cached)
  getStatus(id: string): Promise<PipelineStatus>;
  setStatus(id: string, status: PipelineStatus): Promise<void>;

  // Cached artifacts
  getStructured(id: string): Promise<CachedArtifact<UnknownRecord[]> | null>;
  setStructured(id: string, artifact: CachedArtifact<UnknownRecord[]>): Promise<void>;
  getEvaluation(id: string): Promise<CachedArtifact<EvaluationResult> | null>;
  setEvaluation(id: string, artifact: CachedArtifact<EvaluationResult>): Promise<void>;
  getSimulation(id: string): Promise<CachedArtifact<SimulationResult> | null>;
  setSimulation(id: string, artifact: CachedArtifact<SimulationResult>): Promise<void>;

  // Activity log
  appendActivity(id: string, entry: ActivityEntry): Promise<void>;
  getActivity(id: string, limit?: number): Promise<ActivityEntry[]>;
}
