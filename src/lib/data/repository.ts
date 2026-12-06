import type { ActivityItem, SectionSummary, World } from "./types";

/**
 * The single seam between the UI and wherever data lives.
 *
 * Pages and components depend on this interface only. Today it is backed by
 * in-memory sample data; later a Supabase implementation can sit beside it,
 * and demo mode is simply choosing the sample implementation at runtime.
 */
export interface SomewhereRepository {
  /** Which backing store this is — useful for a "demo" badge in the UI. */
  readonly mode: "sample" | "live";
  getWorld(): Promise<World>;
  getSectionSummaries(): Promise<SectionSummary[]>;
  getRecentActivity(limit?: number): Promise<ActivityItem[]>;
}
