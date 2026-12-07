/** Domain types shared by every data source (sample data now, Supabase later). */

export type SectionKey = "world" | "adventures" | "memories" | "notes" | "collections";

export type Season = "spring" | "summer" | "autumn" | "winter";

export type DecorationKind =
  "fern" | "moss" | "stone" | "driftwood" | "waterplant" | "mushroom" | "pebbles" | "lantern";

export interface Decoration {
  id: string;
  kind: DecorationKind;
  name: string;
  /** Position in the terrarium scene, as a 0–100 percentage of its width. */
  x: number;
  /** Rough depth: "back" items sit behind the shrimp's hiding spots. */
  layer: "back" | "mid" | "front";
  /** Total shared XP at which this decoration appears in the world. */
  unlockAtXp: number;
  /** Derived from total XP. */
  unlocked: boolean;
  /** Short hint shown for locked decorations. */
  unlockHint?: string;
}

/** A place in the scene that leads to one of the app's sections. */
export interface Hotspot {
  id: string;
  section: Exclude<SectionKey, "world">;
  label: string;
  /** Position as a percentage of the scene. */
  x: number;
  y: number;
}

export interface WorldProgress {
  level: number;
  /** XP earned within the current level. */
  xp: number;
  xpForNextLevel: number;
  totalXp: number;
  decorationsUnlocked: number;
  decorationsTotal: number;
}

export interface World {
  name: string;
  tagline: string;
  season: Season;
  progress: WorldProgress;
  decorations: Decoration[];
  hotspots: Hotspot[];
}

export interface SectionSummary {
  key: Exclude<SectionKey, "world">;
  /** A single quiet line, e.g. "3 adventures to look forward to". */
  blurb: string;
  count: number;
}

export interface ActivityItem {
  id: string;
  section: Exclude<SectionKey, "world">;
  text: string;
  /** ISO date; format it in the UI, not here. */
  at: string;
}

/* ---------------------------- Adventures ---------------------------- */

export type AdventureStatus = "wishlist" | "planned" | "completed";

export type AdventureCategory = "food" | "outdoors" | "day-trip" | "creative" | "home" | "other";

/** Optional quest tag: a gentle challenge that earns more XP when completed. */
export type QuestLevel = "cosy" | "curious" | "bold";

export interface AdventureInput {
  title: string;
  description: string;
  category: AdventureCategory;
  status: AdventureStatus;
  location: string;
  link: string;
  /** YYYY-MM-DD, when you hope to do it. */
  proposedDate: string | null;
  /** Planning notes: what to bring, bookings, ideas. */
  notes: string;
  questLevel: QuestLevel | null;
}

export interface Adventure extends AdventureInput {
  id: string;
  createdAt: string;
  /** YYYY-MM-DD, set when completed. */
  completedDate: string | null;
  /** XP this adventure earns (or earned) on completion. Derived. */
  xp: number;
}

export interface CompletionResult {
  adventure: Adventure;
  xpGained: number;
  totalXp: number;
  /** The new level, if completing this adventure raised it. */
  levelUp: number | null;
  /** Decorations that appeared in the world because of this completion. */
  unlocked: Decoration[];
}

/* ----------------------------- Memories ----------------------------- */

/** Little botanical illustrations used when a memory has no photo (and in demo data). */
export type ArtKey = "fern" | "shell" | "mug" | "moon" | "jar" | "leaf" | "pot" | "sun";

export interface MemoryInput {
  title: string;
  /** A short line, shown on the card in handwriting. */
  caption: string;
  /** A longer journal entry. */
  body: string;
  /** YYYY-MM-DD, when it happened. */
  date: string;
  location: string;
  /** Lower-case, no '#', at most 8. */
  tags: string[];
  albumId: string | null;
  /** The completed adventure this memory belongs to, if any. */
  adventureId: string | null;
  /** Resized images as data URLs. Real storage arrives with the backend. */
  photos: string[];
  art: ArtKey | null;
}

export interface Memory extends MemoryInput {
  id: string;
  createdAt: string;
}

export interface AlbumInput {
  name: string;
  description: string;
}

export interface Album extends AlbumInput {
  id: string;
}
