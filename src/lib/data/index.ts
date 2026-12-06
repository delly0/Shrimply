import type { ShrimplyRepository } from "./repository";
import { createSampleRepository } from "./sample";

export type { ShrimplyRepository, DemoRepository } from "./repository";
export * from "./types";
export { NotFoundError, ValidationError } from "./errors";

/**
 * The one place that decides which data source server code uses.
 * There is no backend yet, so it is always the sample repository.
 * A later milestone will return a Supabase-backed repository here unless
 * demo mode is on. In the browser, see `client.tsx`.
 */
export function getRepository(): ShrimplyRepository {
  return createSampleRepository();
}
