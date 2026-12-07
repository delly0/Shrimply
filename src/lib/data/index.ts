import type { ShrimplyRepository } from "./repository";
import { createLocalRepository } from "./local";

export type { ShrimplyRepository, LocalRepository } from "./repository";
export * from "./types";
export { NotFoundError, ValidationError } from "./errors";

/**
 * The one place that decides which data source server code uses.
 * There is no backend yet, so it is always the (empty) local repository.
 * A later milestone will return a Supabase-backed repository here unless
 * used. In the browser, see `client.tsx`.
 */
export function getRepository(): ShrimplyRepository {
  return createLocalRepository();
}
