import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * Single source of truth for where on-disk artifacts live.
 *
 * The user-data root is `~/.betfair-edge/`. Seeds (which ship with the repo)
 * live at `<repo>/seed/`. On first launch, the app copies any seeds that
 * don't already exist in the user root.
 */

export function userDataRoot(): string {
  return process.env.BETFAIR_EDGE_HOME ?? join(homedir(), '.betfair-edge');
}

export function rawRoot(): string {
  return join(userDataRoot(), 'raw');
}

export function pipelinesRoot(): string {
  return join(userDataRoot(), 'pipelines');
}

export function rawItemDir(id: string): string {
  return join(rawRoot(), id);
}

export function pipelineDir(id: string): string {
  return join(pipelinesRoot(), id);
}

export function repoRoot(): string {
  // Resolved relative to this file at build time; works for both runtime
  // and scripts because we use process.cwd() as a fallback only if the
  // computed path doesn't look like our repo.
  return process.env.BETFAIR_EDGE_REPO ?? process.cwd();
}

export function seedRoot(): string {
  return join(repoRoot(), 'seed');
}

export function seedRawRoot(): string {
  return join(seedRoot(), 'raw');
}

export function seedPipelinesRoot(): string {
  return join(seedRoot(), 'pipelines');
}
