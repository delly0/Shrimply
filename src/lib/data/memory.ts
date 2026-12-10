import { NotFoundError, ValidationError } from "./errors";
import {
  type StoredAdventure,
  adventureToInput,
  emptyAdventureInput,
  validateAdventureInput,
} from "./adventures";
import { DEFAULT_SHRIMP, UNSTARTED, validateShrimpColor, validateTankName } from "./terrariums";
import { collectionsSummary, validateCollectionInput, validateItemInput } from "./collections";
import { notesSummary, validateNoteInput } from "./notes";
import { byNewest, deriveActivity, deriveSummaries, deriveWorld } from "./derive";
import {
  emptyMemoryInput,
  memoryToInput,
  validateAlbumInput,
  validateMemoryInput,
  validatePlacement,
} from "./memories";
import type { LocalRepository } from "./repository";
import type {
  ActivityItem,
  Album,
  Collection,
  Decoration,
  Hotspot,
  Memory,
  MemoryInput,
  Note,
  Season,
  SectionSummary,
  ShrimpColor,
  Terrarium,
} from "./types";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface MemoryRepositoryOptions {
  mode: "local" | "live";
  world: { name: string; tagline: string; season: Season };
  /** Decorations that are always in the world; memories add their own keepsakes. */
  decorations: Decoration[];
  hotspots: Hotspot[];
  adventures: StoredAdventure[];
  memories: Memory[];
  albums: Album[];
  notes?: Note[];
  collections?: Collection[];
  /** Tanks already on the shelf. A fresh open one is made if there isn't any. */
  terrariums?: StoredTerrarium[];
  /** Summaries and activity for sections that aren't built yet. */
  otherSummaries: SectionSummary[];
  otherActivity: ActivityItem[];
  /** When given, changes are saved here (e.g. localStorage in demo mode). */
  storage?: StorageLike;
  storageKey?: string;
}

/** A tank as kept on this device (no counts; those are worked out). */
export type StoredTerrarium = Omit<Terrarium, "memoryCount">;

/** Ideas saved before lists existed are date ideas. */
const withList = (a: StoredAdventure): StoredAdventure => ({ ...a, list: a.list ?? "date" });

const clone = <T>(v: T): T => structuredClone(v);

function newId(prefix: string): string {
  const c = globalThis.crypto;
  const rand =
    c && "randomUUID" in c ? c.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";

function isStoredAdventureList(v: unknown): v is StoredAdventure[] {
  return (
    Array.isArray(v) &&
    v.every(
      (a) =>
        isObject(a) &&
        typeof a.id === "string" &&
        typeof a.title === "string" &&
        typeof a.status === "string" &&
        typeof a.category === "string",
    )
  );
}

function isMemoryList(v: unknown): v is Memory[] {
  return (
    Array.isArray(v) &&
    v.every(
      (m) =>
        isObject(m) &&
        typeof m.id === "string" &&
        typeof m.title === "string" &&
        typeof m.date === "string" &&
        Array.isArray(m.tags) &&
        Array.isArray(m.photos),
    )
  );
}

function isTankList(v: unknown): v is StoredTerrarium[] {
  return (
    Array.isArray(v) &&
    v.every((t) => isObject(t) && typeof t.id === "string" && typeof t.startedAt === "string") &&
    v.filter((t) => isObject(t) && t.closedAt == null).length === 1
  );
}

function isAlbumList(v: unknown): v is Album[] {
  return (
    Array.isArray(v) &&
    v.every((a) => isObject(a) && typeof a.id === "string" && typeof a.name === "string")
  );
}

/**
 * An in-memory repository. Adventures, memories and albums are the only mutable
 * state. Everything else (XP, level, unlocked decorations, summaries, activity)
 * is derived from them on read, so nothing can drift out of sync.
 */
export function createMemoryRepository(opts: MemoryRepositoryOptions): LocalRepository {
  const key = opts.storageKey ?? "shrimply:local:v1";
  let adventures: StoredAdventure[] = clone(opts.adventures).map(withList);
  let memories: Memory[] = clone(opts.memories);
  let albums: Album[] = clone(opts.albums);
  let notes: Note[] = clone(opts.notes ?? []);
  let collections: Collection[] = clone(opts.collections ?? []);
  const freshTank = (first = false): StoredTerrarium => ({
    id: first ? "tank_first" : newId("tank"),
    name: null,
    startedAt: first ? UNSTARTED : new Date().toISOString(),
    closedAt: null,
    shrimp: { mine: DEFAULT_SHRIMP, partner: DEFAULT_SHRIMP },
  });
  let tanks: StoredTerrarium[] = clone(opts.terrariums ?? []);
  if (!tanks.some((t) => !t.closedAt)) tanks = [freshTank(tanks.length === 0), ...tanks];
  const openTank = () => tanks.find((t) => !t.closedAt)!;
  /** Memories from before tanks existed live in the open one. */
  const tankOf = (m: Memory) =>
    tanks.find((t) => t.id === m.terrariumId) ?? tanks.find((t) => !t.closedAt)!;
  const withCount = (t: StoredTerrarium): Terrarium => ({
    ...clone(t),
    memoryCount: memories.filter((m) => tankOf(m).id === t.id).length,
  });
  let saveFailed = false;
  const listeners = new Set<() => void>();

  const notify = () => listeners.forEach((l) => l());

  const persist = () => {
    if (!opts.storage) return;
    try {
      opts.storage.setItem(
        key,
        JSON.stringify({ adventures, memories, albums, notes, collections, terrariums: tanks }),
      );
      saveFailed = false;
    } catch {
      // Storage can be full or blocked (private windows). The app keeps working in
      // memory for this visit, and callers can check `saveFailed` to say so.
      saveFailed = true;
    }
  };

  /** The first tank starts when anything first happens on this device. */
  const stamp = () => {
    tanks = tanks.map((t) =>
      t.startedAt === UNSTARTED ? { ...t, startedAt: new Date().toISOString() } : t,
    );
  };

  const commit = () => {
    stamp();
    persist();
    notify();
  };

  const findAdventure = (id: string) => {
    const a = adventures.find((x) => x.id === id);
    if (!a) throw new NotFoundError("Adventure", id);
    return a;
  };

  const findMemory = (id: string) => {
    const m = memories.find((x) => x.id === id);
    if (!m) throw new NotFoundError("Memory", id);
    return m;
  };

  const replaceAdventure = (next: StoredAdventure) => {
    adventures = adventures.map((a) => (a.id === next.id ? next : a));
  };

  const references = (keepAdventureId: string | null = null) => ({
    albumIds: new Set(albums.map((a) => a.id)),
    completedAdventureIds: new Set(
      adventures
        .filter((a) => a.status === "completed" || a.id === keepAdventureId)
        .map((a) => a.id),
    ),
  });

  const repo: LocalRepository = {
    mode: opts.mode,

    get saveFailed() {
      return saveFailed;
    },

    async getWorld(terrariumId) {
      const tank = terrariumId ? tanks.find((t) => t.id === terrariumId) : openTank();
      if (!tank) throw new NotFoundError("Terrarium", terrariumId ?? "");
      return deriveWorld(
        opts,
        memories.filter((m) => tankOf(m).id === tank.id),
        withCount(tank),
      );
    },

    async listTerrariums() {
      const open = tanks.filter((t) => !t.closedAt);
      const closed = tanks
        .filter((t) => t.closedAt)
        .sort((a, b) => (a.closedAt! < b.closedAt! ? 1 : -1));
      return [...open, ...closed].map(withCount);
    },

    async closeTerrarium(name) {
      const label = validateTankName(name);
      stamp();
      const current = openTank();
      const closed: StoredTerrarium = {
        ...current,
        name: label,
        closedAt: new Date().toISOString(),
      };
      // The new tank starts with the same two shrimp colours, which you can change.
      tanks = [
        { ...freshTank(), shrimp: clone(current.shrimp) },
        ...tanks.filter((t) => t !== current),
        closed,
      ];
      memories = memories.map((m) => (m.terrariumId ? m : { ...m, terrariumId: current.id }));
      commit();
      return withCount(closed);
    },

    async setShrimpColor(terrariumId, color) {
      const next = validateShrimpColor(color) as ShrimpColor;
      const tank = tanks.find((t) => t.id === terrariumId);
      if (!tank) throw new NotFoundError("Terrarium", terrariumId);
      if (tank.closedAt) throw new ValidationError({ color: "That terrarium is closed" });
      tank.shrimp = { ...tank.shrimp, mine: next };
      commit();
      return withCount(tank);
    },

    async listCollections() {
      return clone([...collections].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
    },

    async createCollection(input) {
      const value = validateCollectionInput(
        input,
        collections.map((c) => c.name),
      );
      const created: Collection = {
        ...value,
        id: newId("col"),
        createdAt: new Date().toISOString(),
        items: [],
      };
      collections = [created, ...collections];
      commit();
      return clone(created);
    },

    async deleteCollection(id) {
      if (!collections.some((c) => c.id === id)) throw new NotFoundError("Collection", id);
      collections = collections.filter((c) => c.id !== id);
      commit();
    },

    async addCollectionItem(collectionId, input) {
      const col = collections.find((c) => c.id === collectionId);
      if (!col) throw new NotFoundError("Collection", collectionId);
      const item = {
        ...validateItemInput(
          input,
          memories.map((x) => x.id),
        ),
        id: newId("item"),
        collectionId,
        addedBy: null,
        createdAt: new Date().toISOString(),
      };
      col.items = [...col.items, item];
      commit();
      return clone(item);
    },

    async deleteCollectionItem(collectionId, itemId) {
      const col = collections.find((c) => c.id === collectionId);
      if (!col) throw new NotFoundError("Collection", collectionId);
      if (!col.items.some((i) => i.id === itemId)) throw new NotFoundError("Item", itemId);
      col.items = col.items.filter((i) => i.id !== itemId);
      commit();
    },

    async listNotes() {
      return clone([...notes].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
    },

    async createNote(input) {
      const { body } = validateNoteInput(input);
      // On one device there's no partner to hide it from, so it's simply kept.
      const created: Note = {
        id: newId("note"),
        body,
        authorId: null,
        authorName: "You",
        mine: true,
        createdAt: new Date().toISOString(),
        openedAt: null,
      };
      notes = [created, ...notes];
      commit();
      return clone(created);
    },

    async openNote(id) {
      const n = notes.find((x) => x.id === id);
      if (!n) throw new NotFoundError("Note", id);
      if (!n.mine && !n.openedAt) {
        n.openedAt = new Date().toISOString();
        commit();
      }
      return clone(n);
    },

    async deleteNote(id) {
      const n = notes.find((x) => x.id === id);
      if (!n) throw new NotFoundError("Note", id);
      if (!n.mine)
        throw new ValidationError({ note: "Only the person who wrote it can take it back" });
      notes = notes.filter((x) => x.id !== id);
      commit();
    },

    async getSectionSummaries() {
      return deriveSummaries(adventures, memories.length, [
        notesSummary(notes.length),
        collectionsSummary(
          collections.length,
          collections.reduce((n, c) => n + c.items.length, 0),
        ),
        ...opts.otherSummaries.filter((s) => s.key !== "notes" && s.key !== "collections"),
      ]);
    },

    async getRecentActivity(limit = 5) {
      return deriveActivity(adventures, memories, opts.otherActivity, limit);
    },

    /* ----------------------------- adventures ----------------------------- */

    async listAdventures() {
      return clone(adventures);
    },

    async createAdventure(input) {
      const value = validateAdventureInput({ ...emptyAdventureInput(), ...input });
      if (value.status === "completed") {
        throw new ValidationError({ status: "Add it first, then mark it done to earn XP" });
      }
      const created: StoredAdventure = {
        ...value,
        id: newId("adv"),
        createdAt: new Date().toISOString(),
        completedDate: null,
      };
      adventures = [created, ...adventures];
      commit();
      return clone(created);
    },

    async updateAdventure(id, patch) {
      const current = findAdventure(id);
      const value = validateAdventureInput({ ...adventureToInput(current), ...patch });
      if (value.status === "completed" && current.status !== "completed") {
        throw new ValidationError({ status: "Use “Mark done” to complete an adventure" });
      }
      // Moving away from "completed" clears the completion date; staying completed keeps it.
      const completedDate = value.status === "completed" ? current.completedDate : null;
      const next: StoredAdventure = { ...current, ...value, completedDate };
      replaceAdventure(next);
      commit();
      return clone(next);
    },

    async deleteAdventure(id) {
      findAdventure(id);
      adventures = adventures.filter((a) => a.id !== id);
      // Memories outlive the adventure they came from; they just lose the link.
      memories = memories.map((m) => (m.adventureId === id ? { ...m, adventureId: null } : m));
      commit();
    },

    async completeAdventure(id, completedOn) {
      const current = findAdventure(id);
      if (current.status === "completed") return clone(current);
      const next: StoredAdventure = { ...current, status: "completed", completedDate: completedOn };
      replaceAdventure(next);
      commit();
      return clone(next);
    },

    /* ------------------------------ memories ------------------------------ */

    async listMembers() {
      return [];
    },

    async listMemories() {
      return clone([...memories].sort(byNewest));
    },

    async createMemory(input) {
      const value = validateMemoryInput({ ...emptyMemoryInput(), ...input }, references());
      const created: Memory = {
        ...value,
        id: newId("mem"),
        createdAt: new Date().toISOString(),
        terrariumId: openTank().id,
      };
      memories = [created, ...memories];
      commit();
      return clone(created);
    },

    async updateMemory(id, patch) {
      const current = findMemory(id);
      const merged: MemoryInput = { ...memoryToInput(current), ...patch };
      // An existing link stays valid even if the adventure was reopened since.
      const keep = merged.adventureId === current.adventureId ? current.adventureId : null;
      const value = validateMemoryInput(merged, references(keep));
      const next: Memory = { ...current, ...value };
      memories = memories.map((m) => (m.id === id ? next : m));
      commit();
      return clone(next);
    },

    async moveKeepsake(id, placement) {
      const spot = validatePlacement(placement);
      const current = findMemory(id);
      const next: Memory = { ...current, placement: spot };
      memories = memories.map((m) => (m.id === id ? next : m));
      commit();
      return clone(next);
    },

    async deleteMemory(id) {
      findMemory(id);
      memories = memories.filter((m) => m.id !== id);
      for (const col of collections)
        for (const item of col.items) if (item.memoryId === id) item.memoryId = null;
      commit();
    },

    async listAlbums() {
      return clone(albums);
    },

    async createAlbum(input) {
      const value = validateAlbumInput(
        input,
        albums.map((a) => a.name),
      );
      const created: Album = { ...value, id: newId("alb") };
      albums = [...albums, created];
      commit();
      return clone(created);
    },

    async deleteAlbum(id) {
      if (!albums.some((a) => a.id === id)) throw new NotFoundError("Album", id);
      albums = albums.filter((a) => a.id !== id);
      memories = memories.map((m) => (m.albumId === id ? { ...m, albumId: null } : m));
      commit();
    },

    /* ------------------------------ plumbing ------------------------------ */

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    reloadFromStorage() {
      if (!opts.storage) return;
      try {
        const raw = opts.storage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        let changed = false;
        // Each part is checked on its own, so data saved by an older version
        // (adventures only) still loads and the newer parts keep their seed.
        if (isStoredAdventureList(parsed.adventures)) {
          adventures = parsed.adventures.map(withList);
          changed = true;
        }
        if (isMemoryList(parsed.memories)) {
          memories = parsed.memories;
          changed = true;
        }
        if (isAlbumList(parsed.albums)) {
          albums = parsed.albums;
          changed = true;
        }
        if (
          Array.isArray(parsed.collections) &&
          parsed.collections.every(
            (c) => isObject(c) && typeof c.id === "string" && Array.isArray(c.items),
          )
        ) {
          collections = parsed.collections as Collection[];
          changed = true;
        }
        if (
          Array.isArray(parsed.notes) &&
          parsed.notes.every(
            (n) => isObject(n) && typeof n.id === "string" && typeof n.body === "string",
          )
        ) {
          notes = parsed.notes as Note[];
          changed = true;
        }
        if (isTankList(parsed.terrariums)) {
          tanks = parsed.terrariums as StoredTerrarium[];
          changed = true;
        }
        if (changed) notify();
      } catch {
        // Corrupt or unavailable storage: keep what we have.
      }
    },

    clearAll() {
      adventures = clone(opts.adventures).map(withList);
      memories = clone(opts.memories);
      albums = clone(opts.albums);
      notes = clone(opts.notes ?? []);
      collections = clone(opts.collections ?? []);
      tanks = clone(opts.terrariums ?? []);
      if (!tanks.some((t) => !t.closedAt)) tanks = [freshTank(tanks.length === 0), ...tanks];
      saveFailed = false;
      try {
        opts.storage?.removeItem(key);
      } catch {
        // ignore
      }
      notify();
    },
  };

  return repo;
}
