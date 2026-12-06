import type {
  ActivityItem,
  Adventure,
  AdventureInput,
  CompletionResult,
  SectionSummary,
  World,
} from "./types";

/**
 * The single seam between the UI and wherever data lives.
 *
 * Pages and components depend on this interface only. Today it is backed by
 * an in-memory store (optionally persisted to the browser for demo mode);
 * later a Supabase implementation can sit beside it.
 *
 * Domain rules that must stay consistent (XP, level, unlocked decorations)
 * live behind these methods, so a real backend can do them in one transaction.
 */
export interface ShrimplyRepository {
  /** Which backing store this is — useful for a "demo" badge in the UI. */
  readonly mode: "sample" | "live";

  getWorld(): Promise<World>;
  getSectionSummaries(): Promise<SectionSummary[]>;
  getRecentActivity(limit?: number): Promise<ActivityItem[]>;

  listAdventures(): Promise<Adventure[]>;
  /** Throws ValidationError for bad input. */
  createAdventure(input: AdventureInput): Promise<Adventure>;
  /** Throws NotFoundError / ValidationError. */
  updateAdventure(id: string, patch: Partial<AdventureInput>): Promise<Adventure>;
  deleteAdventure(id: string): Promise<void>;
  /** Marks an adventure done and returns what it earned. Idempotent. */
  completeAdventure(id: string, completedOn: string): Promise<CompletionResult>;

  /** Called after any change (including from another tab). Returns an unsubscribe. */
  subscribe(listener: () => void): () => void;
}

/** A repository that can also be reset and re-read; used for demo mode. */
export interface DemoRepository extends ShrimplyRepository {
  reloadFromStorage(): void;
  resetToSeed(): void;
}
