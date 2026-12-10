import { DEFAULT_SHRIMP, isShrimpColor } from "./terrariums";
import type {
  Collection,
  CollectionItem,
  Note,
  Adventure,
  Album,
  ArtKey,
  DecorationKind,
  Memory,
  ShrimpColor,
  Sketch,
  Terrarium,
} from "./types";

/** Rows as they sit in Postgres (snake_case). The mapping lives here so it can be tested alone. */
export interface AdventureRow {
  id: string;
  title: string;
  description: string;
  list?: Adventure["list"];
  category: Adventure["category"];
  status: Adventure["status"];
  location: string;
  link: string;
  proposed_date: string | null;
  notes: string;
  completed_date: string | null;
  created_at: string;
}

export interface AlbumRow {
  id: string;
  name: string;
  description: string;
}

export interface MemoryRow {
  id: string;
  title: string;
  caption: string;
  body: string;
  date: string;
  location: string;
  tags: string[];
  album_id: string | null;
  adventure_id: string | null;
  photo_paths: string[];
  art: ArtKey | null;
  keepsake: DecorationKind | null;
  terrarium_x?: number | null;
  terrarium_y?: number | null;
  terrarium_id?: string | null;
  sketch?: Sketch | null;
  created_at: string;
  created_by?: string | null;
}

export const toAdventure = (r: AdventureRow): Adventure => ({
  id: r.id,
  title: r.title,
  list: r.list ?? "date",
  description: r.description,
  category: r.category,
  status: r.status,
  location: r.location,
  link: r.link,
  proposedDate: r.proposed_date,
  notes: r.notes,
  completedDate: r.completed_date,
  createdAt: r.created_at,
});

export const adventureValues = (a: Omit<Adventure, "id" | "createdAt" | "completedDate">) => ({
  title: a.title,
  list: a.list,
  description: a.description,
  category: a.category,
  status: a.status,
  location: a.location,
  link: a.link,
  proposed_date: a.proposedDate,
  notes: a.notes,
});

export const toAlbum = (r: AlbumRow): Album => ({
  id: r.id,
  name: r.name,
  description: r.description,
});

/** `urls` maps a stored photo path to a link the browser can show. */
export const toMemory = (r: MemoryRow, urls: ReadonlyMap<string, string>): Memory => ({
  id: r.id,
  title: r.title,
  caption: r.caption,
  body: r.body,
  date: r.date,
  location: r.location,
  tags: r.tags ?? [],
  albumId: r.album_id,
  adventureId: r.adventure_id,
  photos: (r.photo_paths ?? []).flatMap((p) => (urls.has(p) ? [urls.get(p)!] : [])),
  art: r.art,
  keepsake: r.keepsake,
  placement:
    r.terrarium_x != null && r.terrarium_y != null ? { x: r.terrarium_x, y: r.terrarium_y } : null,
  sketch: r.sketch ?? null,
  terrariumId: r.terrarium_id ?? null,
  createdAt: r.created_at,
  createdBy: r.created_by ?? null,
});

export interface TerrariumRow {
  id: string;
  world_id: string;
  name: string | null;
  shrimp_colors: Record<string, string> | null;
  started_at: string;
  closed_at: string | null;
}

/** `me` is the signed-in person; the other colour in the row belongs to their partner. */
export const toTerrarium = (r: TerrariumRow, me: string | null, memoryCount: number): Terrarium => {
  const colors = r.shrimp_colors ?? {};
  const theirs = Object.entries(colors).find(([id]) => id !== me)?.[1];
  return {
    id: r.id,
    name: r.name,
    startedAt: r.started_at,
    closedAt: r.closed_at,
    shrimp: {
      mine: isShrimpColor(me ? colors[me] : undefined)
        ? (colors[me!] as ShrimpColor)
        : DEFAULT_SHRIMP,
      partner: isShrimpColor(theirs) ? theirs : DEFAULT_SHRIMP,
    },
    memoryCount,
  };
};

/** Decodes a `data:image/...;base64,` URL (as made by the photo resizer) for upload. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:(image\/[a-z+.-]+);base64,(.*)$/i.exec(dataUrl);
  if (!match) throw new Error("That photo isn't in a format we can save.");
  const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: match[1] });
}

export const extensionFor = (mime: string) =>
  mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";

export interface NoteRow {
  id: string;
  world_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
  opened_at: string | null;
}

/** `names` maps a member's user id to the name to show; `me` is the signed-in person. */
export const toNote = (r: NoteRow, me: string | null, names: Map<string, string>): Note => ({
  id: r.id,
  body: r.body,
  authorId: r.author_id,
  authorName:
    (r.author_id && names.get(r.author_id)) || (r.author_id === me ? "You" : "Your partner"),
  mine: r.author_id === me,
  createdAt: r.created_at,
  openedAt: r.opened_at,
});

export interface CollectionRow {
  id: string;
  world_id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface CollectionItemRow {
  id: string;
  world_id: string;
  collection_id: string;
  title: string;
  note: string;
  memory_id: string | null;
  added_by: string | null;
  created_at: string;
}

export const toCollectionItem = (
  r: CollectionItemRow,
  me: string | null,
  names: Map<string, string>,
): CollectionItem => ({
  id: r.id,
  collectionId: r.collection_id,
  title: r.title,
  note: r.note,
  memoryId: r.memory_id,
  addedBy: r.added_by
    ? (names.get(r.added_by) ?? (r.added_by === me ? "You" : "Your partner"))
    : null,
  createdAt: r.created_at,
});

export const toCollection = (r: CollectionRow, items: CollectionItem[]): Collection => ({
  id: r.id,
  name: r.name,
  description: r.description,
  createdAt: r.created_at,
  items: [...items].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)),
});
