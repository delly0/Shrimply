import type {
  ActivityItem,
  Adventure,
  AdventureInput,
  Album,
  Collection,
  CollectionInput,
  CollectionItem,
  CollectionItemInput,
  AlbumInput,
  Member,
  Note,
  NoteInput,
  Memory,
  MemoryInput,
  Placement,
  SectionSummary,
  ShrimpColor,
  Terrarium,
  World,
} from "./types";

/**
 * The single seam between the UI and wherever data lives.
 *
 * Pages and components depend on this interface only. Today it is backed by
 * an in-memory store (optionally persisted to the browser for demo mode);
 * later a Supabase implementation can sit beside it.
 *
 * Domain rules that must stay consistent (the world is derived from memories)
 * live behind these methods, so a real backend can do them in one transaction.
 */
export interface ShrimplyRepository {
  /** Which backing store this is — useful for a "demo" badge in the UI. */
  readonly mode: "local" | "live";

  /** The tank you're filling now, or a specific one from the shelf. */
  getWorld(terrariumId?: string): Promise<World>;
  /** Every tank, the one you're filling first, then closed ones newest first. */
  listTerrariums(): Promise<Terrarium[]>;
  /**
   * Closes the current tank (it moves to the shelf, as it is) and opens a fresh one.
   * Returns the tank that was closed. The name is optional.
   */
  closeTerrarium(name?: string): Promise<Terrarium>;
  /** Sets the colour of your own shrimp in an open tank. */
  setShrimpColor(terrariumId: string, color: ShrimpColor): Promise<Terrarium>;
  getSectionSummaries(): Promise<SectionSummary[]>;
  getRecentActivity(limit?: number): Promise<ActivityItem[]>;

  listAdventures(): Promise<Adventure[]>;
  /** Throws ValidationError for bad input. */
  createAdventure(input: AdventureInput): Promise<Adventure>;
  /** Throws NotFoundError / ValidationError. */
  updateAdventure(id: string, patch: Partial<AdventureInput>): Promise<Adventure>;
  deleteAdventure(id: string): Promise<void>;
  /** Marks an adventure done. Idempotent. */
  completeAdventure(id: string, completedOn: string): Promise<Adventure>;

  /** The people in this world. Empty when data is kept on this device only. */
  listMembers(): Promise<Member[]>;

  /** Newest first. */
  listMemories(): Promise<Memory[]>;
  /** Throws ValidationError for bad input (including unknown album/adventure links). */
  createMemory(input: MemoryInput): Promise<Memory>;
  updateMemory(id: string, patch: Partial<MemoryInput>): Promise<Memory>;
  deleteMemory(id: string): Promise<void>;
  /** Puts a memory's keepsake somewhere in the terrarium. Null goes back to automatic. */
  moveKeepsake(id: string, placement: Placement | null): Promise<Memory>;
  listAlbums(): Promise<Album[]>;
  createAlbum(input: AlbumInput): Promise<Album>;
  /** Memories in the album are kept; they just leave it. */
  deleteAlbum(id: string): Promise<void>;

  /** Newest first, each with its items. */
  listCollections(): Promise<Collection[]>;
  /** Throws ValidationError, including for a name you already use. */
  createCollection(input: CollectionInput): Promise<Collection>;
  /** Removes the collection and everything in it. */
  deleteCollection(id: string): Promise<void>;
  addCollectionItem(collectionId: string, input: CollectionItemInput): Promise<CollectionItem>;
  deleteCollectionItem(collectionId: string, itemId: string): Promise<void>;

  /** Newest first. */
  listNotes(): Promise<Note[]>;
  /** Throws ValidationError for an empty or over-long note. */
  createNote(input: NoteInput): Promise<Note>;
  /** Opens a note from your partner. Idempotent; opening your own does nothing. */
  openNote(id: string): Promise<Note>;
  /** Only the person who wrote a note can take it back. */
  deleteNote(id: string): Promise<void>;

  /** Called after any change (including from another tab). Returns an unsubscribe. */
  subscribe(listener: () => void): () => void;
}

/** True for the on-device repository, which can be cleared and re-read. */
export function isLocal(repo: ShrimplyRepository): repo is LocalRepository {
  return "clearAll" in repo;
}

/** A repository that can also be reset and re-read; used for demo mode. */
export interface LocalRepository extends ShrimplyRepository {
  /** True if the last attempt to save to browser storage failed (e.g. storage full). */
  readonly saveFailed: boolean;
  reloadFromStorage(): void;
  clearAll(): void;
}
