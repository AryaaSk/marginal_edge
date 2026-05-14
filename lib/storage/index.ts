import { LocalPipelineStore } from './localPipelineStore.ts';
import { LocalRawDataStore } from './localRawStore.ts';
import { ensureSeeded } from './seedOnFirstRun.ts';

/**
 * Singleton storage instances. The first call into either store ensures
 * the user-data directory has been seeded with bundled examples.
 */

export const rawStore = new LocalRawDataStore();
export const pipelineStore = new LocalPipelineStore();

let seedingDone = false;
export async function getStorage() {
  if (!seedingDone) {
    await ensureSeeded();
    seedingDone = true;
  }
  return { rawStore, pipelineStore };
}

export { LocalPipelineStore, LocalRawDataStore };
export * from './types.ts';
