/** Domain types shared by every data source (sample data now, Supabase later). */

export type SectionKey = "world" | "adventures" | "memories" | "notes" | "collections";

export type Season = "spring" | "summer" | "autumn" | "winter";

export type DecorationKind =
  "fern" | "moss" | "stone" | "driftwood" | "waterplant" | "mushroom" | "pebbles" | "lantern";

export type SketchKind = "item" | "animal" | "plant";

/** One pen stroke, on a 100 by 100 square. */
export interface SketchStroke {
  color: string;
  width: number;
  points: [number, number][];
}

/** A keepsake the two of you drew yourselves. */
export interface Sketch {
  kind: SketchKind;
  strokes: SketchStroke[];
}

export interface Decoration {
  id: string;
  kind: DecorationKind;
  name: string;
  /** Position in the terrarium scene, as a 0–100 percentage of its width. */
  x: number;
  /**
   * Where the pair put it, front to back: 0 is the far back of the tank, 100 the glass.
   * Absent for automatically placed items.
   */
  y?: number;
  /** Rough depth: "back" items sit behind the shrimp's hiding spots. */
  layer: "back" | "mid" | "front";
  /** Memories with photos grow bigger keepsakes. */
  size: "small" | "large";
  /** Drawn by hand instead of a preset design. */
  sketch?: Sketch;
  /** The memory this keepsake stands for. Null for the world's starting decorations. */
  memoryId: string | null;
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

/** How full the world is. Everything here is counted from the memories themselves. */
export interface WorldProgress {
  memories: number;
  withPhotos: number;
  withoutPhotos: number;
}

export type ShrimpColor = "coral" | "amber" | "rose" | "sky" | "mint" | "lilac" | "slate";

/** One tank in the shelf: open while you fill it, closed when you decide it's full. */
export interface Terrarium {
  id: string;
  /** Optional name you gave it when closing; otherwise it is shown by its dates. */
  name: string | null;
  startedAt: string;
  closedAt: string | null;
  /** Each of your shrimp. "mine" is the signed-in person's. */
  shrimp: { mine: ShrimpColor; partner: ShrimpColor };
  memoryCount: number;
}

export interface World {
  /** Which tank this is. */
  terrarium: Terrarium;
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

/** Which list an idea belongs to. */
export type AdventureList = "date" | "watch" | "place";

export type AdventureCategory =
  | "food"
  | "outdoors"
  | "day-trip"
  | "creative"
  | "home"
  | "culture"
  | "film"
  | "series"
  | "documentary"
  | "anime"
  | "other";

export interface AdventureInput {
  title: string;
  /** Date ideas, things to watch together, or places to go. */
  list: AdventureList;
  description: string;
  category: AdventureCategory;
  status: AdventureStatus;
  location: string;
  link: string;
  /** YYYY-MM-DD, when you hope to do it. */
  proposedDate: string | null;
  /** Planning notes: what to bring, bookings, ideas. */
  notes: string;
}

export interface Adventure extends AdventureInput {
  id: string;
  createdAt: string;
  /** YYYY-MM-DD, set when completed. */
  completedDate: string | null;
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
  /** The object this memory becomes in the terrarium. Null lets the app choose. */
  keepsake: DecorationKind | null;
  /** Your own drawing for the terrarium. It replaces the preset keepsake. */
  sketch?: Sketch | null;
}

/** A spot the pair chose in the terrarium: x across (0-100), y front to back (0-100). */
export interface Placement {
  x: number;
  y: number;
}

export interface Memory extends MemoryInput {
  id: string;
  createdAt: string;
  /** Where its keepsake sits in the terrarium. Null means the app places it. */
  placement?: Placement | null;
  /** The tank it lives in. Set when it's kept. */
  terrariumId?: string | null;
  /** Who kept it (a member's user id). Unknown for memories kept on-device. */
  createdBy?: string | null;
}

/* ---------------------------- Collections ---------------------------- */

export interface CollectionInput {
  name: string;
  description: string;
}

export interface CollectionItemInput {
  title: string;
  note: string;
  /** A memory this item points to, if any. */
  memoryId?: string | null;
}

export interface CollectionItem extends CollectionItemInput {
  memoryId: string | null;
  id: string;
  collectionId: string;
  /** Display name of who added it, when known. */
  addedBy: string | null;
  createdAt: string;
}

/** A group of things you gather together, like favourite cafes or songs. */
export interface Collection extends CollectionInput {
  id: string;
  createdAt: string;
  /** Oldest first, in the order they were added. */
  items: CollectionItem[];
}

/* ------------------------------ Notes ------------------------------ */

export interface NoteInput {
  body: string;
}

/** A short message tucked away for the other person. */
export interface Note {
  id: string;
  body: string;
  authorId: string | null;
  /** The author's display name. */
  authorName: string;
  /** Written by you. */
  mine: boolean;
  createdAt: string;
  /** When your partner opened it. Null until they do. */
  openedAt: string | null;
}

/** Someone in the world, with the name to show for them. */
export interface Member {
  userId: string;
  /** Their chosen display name, or "You" / "Your partner" until they pick one. */
  name: string;
  isMe: boolean;
}

export interface AlbumInput {
  name: string;
  description: string;
}

export interface Album extends AlbumInput {
  id: string;
}
