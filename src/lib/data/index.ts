import type { ShrimplyRepository } from "./repository";
import { createSampleRepository } from "./sample";

export type { ShrimplyRepository } from "./repository";
export * from "./types";

/**
 * The one place that decides which data source the app uses.
 * Milestone 1 has no backend, so it is always the sample repository.
 * A later milestone will return a Supabase-backed repository here unless
 * NEXT_PUBLIC_DEMO_MODE is set.
 */
export function getRepository(): ShrimplyRepository {
  return createSampleRepository();
}
