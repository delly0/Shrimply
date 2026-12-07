import { createMemoryRepository, type StorageLike } from "./memory";
import type { LocalRepository } from "./repository";
import type { Decoration, Hotspot, Season } from "./types";

/**
 * What every world starts with: the scenery and the doors to each section.
 * There is no pre-filled content; memories, adventures and albums start empty.
 */
export const WORLD_BASE: {
  world: { name: string; tagline: string; season: Season };
  decorations: Decoration[];
  hotspots: Hotspot[];
} = {
  world: { name: "Our World", tagline: "A little world of our own.", season: "autumn" },
  decorations: [
    {
      id: "d1",
      kind: "driftwood",
      name: "Old driftwood",
      x: 22,
      layer: "back",
      size: "large",
      memoryId: null,
    },
    {
      id: "d2",
      kind: "fern",
      name: "Curly fern",
      x: 8,
      layer: "mid",
      size: "large",
      memoryId: null,
    },
  ],
  hotspots: [
    { id: "h1", section: "adventures", label: "Adventures", x: 22, y: 38 },
    { id: "h2", section: "memories", label: "Memories", x: 52, y: 62 },
    { id: "h3", section: "notes", label: "Little Notes", x: 38, y: 24 },
    { id: "h4", section: "collections", label: "Collections", x: 76, y: 52 },
  ],
};

/**
 * The repository the app uses today: empty to begin with, and kept in memory.
 * In the browser it saves to `storage` (localStorage), so it survives reloads on that
 * device only. A Supabase-backed repository will replace it for shared, real data.
 */
export function createLocalRepository(storage?: StorageLike): LocalRepository {
  return createMemoryRepository({
    mode: "local",
    ...WORLD_BASE,
    adventures: [],
    memories: [],
    albums: [],
    otherSummaries: [
      { key: "notes", count: 0, blurb: "Coming soon" },
      { key: "collections", count: 0, blurb: "Coming soon" },
    ],
    otherActivity: [],
    storage,
  });
}
