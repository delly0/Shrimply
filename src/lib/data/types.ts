/** Domain types shared by every data source (sample data now, Supabase later). */

export type SectionKey = "world" | "adventures" | "memories" | "quests" | "notes" | "collections";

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
  xp: number;
  xpForNextLevel: number;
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
